import { freeze } from 'immer'
import type { ProjectCommand } from '../domain/commands'
import type { ProjectState } from '../domain/types'
import {
  ProjectSession,
  type ProjectSessionApi,
  type ProjectSessionSnapshot,
  type SessionListener,
} from './ProjectSession'
import type {
  SharedProjectSessionPort,
  SharedProjectSessionRequest,
  SharedProjectSessionResponse,
} from './sharedProjectSessionProtocol'

export class SharedProjectSession implements ProjectSessionApi {
  readonly #port: SharedProjectSessionPort
  readonly #listeners = new Set<SessionListener>()
  #snapshot: ProjectSessionSnapshot
  #disposed = false

  constructor(initialProject: ProjectState, port: SharedProjectSessionPort) {
    const initialSession = new ProjectSession(initialProject)
    this.#snapshot = initialSession.getSnapshot()
    initialSession.dispose()
    this.#port = port
    this.#port.addEventListener('message', this.#receive)
    this.#port.start?.()
  }

  readonly getSnapshot = (): ProjectSessionSnapshot => this.#snapshot

  readonly subscribe = (listener: SessionListener): (() => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  execute(label: string, command: ProjectCommand): boolean {
    return this.#send({ type: 'execute', label, command })
  }

  undo(): boolean {
    return this.#snapshot.history.canUndo && this.#send({ type: 'undo' })
  }

  redo(): boolean {
    return this.#snapshot.history.canRedo && this.#send({ type: 'redo' })
  }

  startNewProject(project: ProjectState): void {
    this.#send({ type: 'new-project', project })
  }

  markSaved(): void {
    this.#send({ type: 'mark-saved' })
  }

  dispose(): void {
    if (this.#disposed) {
      return
    }
    this.#disposed = true
    this.#port.postMessage({ type: 'disconnect' })
    this.#port.removeEventListener('message', this.#receive)
    this.#port.close?.()
    this.#listeners.clear()
  }

  readonly #receive = (event: MessageEvent<SharedProjectSessionResponse>) => {
    if (event.data.type === 'error') {
      console.error(`Shared project command failed: ${event.data.message}`)
      return
    }
    this.#snapshot = freeze(structuredClone(event.data.snapshot), true)
    for (const listener of this.#listeners) {
      listener()
    }
  }

  #send(request: SharedProjectSessionRequest): boolean {
    if (this.#disposed) {
      return false
    }
    this.#port.postMessage(request)
    return true
  }
}
