import { describe, expect, it, vi } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSession } from '../../src/state/ProjectSession'
import { SharedProjectSession } from '../../src/state/SharedProjectSession'
import { SharedProjectSessionHost } from '../../src/state/SharedProjectSessionHost'
import type {
  SharedProjectSessionHostPort,
  SharedProjectSessionPort,
  SharedProjectSessionRequest,
  SharedProjectSessionResponse,
} from '../../src/state/sharedProjectSessionProtocol'

class FakeHostPort implements SharedProjectSessionHostPort {
  readonly posted: SharedProjectSessionResponse[] = []
  onmessage:
    | ((event: MessageEvent<SharedProjectSessionRequest>) => void)
    | null = null

  postMessage(message: SharedProjectSessionResponse): void {
    this.posted.push(structuredClone(message))
  }

  receive(message: SharedProjectSessionRequest): void {
    this.onmessage?.({ data: message } as MessageEvent<SharedProjectSessionRequest>)
  }
}

class FakeClientPort implements SharedProjectSessionPort {
  readonly posted: SharedProjectSessionRequest[] = []
  readonly listeners = new Set<
    (event: MessageEvent<SharedProjectSessionResponse>) => void
  >()

  postMessage(message: SharedProjectSessionRequest): void {
    this.posted.push(structuredClone(message))
  }

  addEventListener(
    _type: 'message',
    listener: (event: MessageEvent<SharedProjectSessionResponse>) => void,
  ): void {
    this.listeners.add(listener)
  }

  removeEventListener(
    _type: 'message',
    listener: (event: MessageEvent<SharedProjectSessionResponse>) => void,
  ): void {
    this.listeners.delete(listener)
  }

  emit(message: SharedProjectSessionResponse): void {
    for (const listener of this.listeners) {
      listener({ data: message } as MessageEvent<SharedProjectSessionResponse>)
    }
  }
}

describe('shared browser project session', () => {
  it('broadcasts one command and one undo to every connected window', () => {
    const host = new SharedProjectSessionHost(createDefaultProject())
    const firstWindow = new FakeHostPort()
    const secondWindow = new FakeHostPort()
    host.connect(firstWindow)
    host.connect(secondWindow)

    firstWindow.receive({
      type: 'execute',
      label: 'Set auxiliary colour',
      command: {
        type: 'register/set-colour',
        register: 'auxiliary',
        value: 9,
      },
    })

    for (const port of [firstWindow, secondWindow]) {
      const response = port.posted.at(-1)
      expect(response?.type).toBe('snapshot')
      if (response?.type === 'snapshot') {
        expect(response.snapshot.project.registers.auxiliary).toBe(9)
        expect(response.snapshot.history.undoLabel).toBe('Set auxiliary colour')
      }
    }

    secondWindow.receive({ type: 'undo' })
    for (const port of [firstWindow, secondWindow]) {
      const response = port.posted.at(-1)
      if (response?.type === 'snapshot') {
        expect(response.snapshot.project.registers.auxiliary).toBe(2)
        expect(response.snapshot.history.canRedo).toBe(true)
      }
    }
    host.dispose()
  })

  it('broadcasts a new project and cleared history to every window', () => {
    const host = new SharedProjectSessionHost(createDefaultProject())
    const firstWindow = new FakeHostPort()
    const secondWindow = new FakeHostPort()
    host.connect(firstWindow)
    host.connect(secondWindow)
    firstWindow.receive({
      type: 'execute',
      label: 'Change AUX',
      command: {
        type: 'register/set-colour',
        register: 'auxiliary',
        value: 9,
      },
    })

    secondWindow.receive({
      type: 'new-project',
      project: createDefaultProject({ name: 'Fresh project' }),
    })

    for (const port of [firstWindow, secondWindow]) {
      const response = port.posted.at(-1)
      expect(response?.type).toBe('snapshot')
      if (response?.type === 'snapshot') {
        expect(response.snapshot.project.name).toBe('Fresh project')
        expect(response.snapshot.documentEpoch).toBe(1)
        expect(response.snapshot.isDirty).toBe(false)
        expect(response.snapshot.history).toEqual({
          canUndo: false,
          canRedo: false,
        })
      }
    }
    host.dispose()
  })

  it('sends commands and publishes immutable worker snapshots locally', () => {
    const port = new FakeClientPort()
    const shared = new SharedProjectSession(createDefaultProject(), port)
    const listener = vi.fn()
    shared.subscribe(listener)

    expect(shared.execute('Set background', {
      type: 'register/set-colour',
      register: 'background',
      value: 6,
    })).toBe(true)
    expect(port.posted.at(-1)).toMatchObject({
      type: 'execute',
      label: 'Set background',
    })

    const authoritative = new ProjectSession(createDefaultProject())
    authoritative.execute('Set background', {
      type: 'register/set-colour',
      register: 'background',
      value: 6,
    })
    port.emit({
      type: 'snapshot',
      snapshot: authoritative.getSnapshot(),
    })

    expect(shared.getSnapshot().project.registers.background).toBe(6)
    expect(Object.isFrozen(shared.getSnapshot().project)).toBe(true)
    expect(listener).toHaveBeenCalledOnce()
    expect(shared.undo()).toBe(true)
    expect(port.posted.at(-1)).toEqual({ type: 'undo' })

    shared.startNewProject(createDefaultProject({ name: 'Fresh project' }))
    expect(port.posted.at(-1)).toMatchObject({
      type: 'new-project',
      project: { name: 'Fresh project' },
    })
    shared.markSaved()
    expect(port.posted.at(-1)).toEqual({ type: 'mark-saved' })

    authoritative.dispose()
    shared.dispose()
    expect(port.posted.at(-1)).toEqual({ type: 'disconnect' })
  })
})
