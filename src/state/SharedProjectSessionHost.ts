import type { ProjectState } from '../domain/types'
import {
  ProjectSession,
  type ProjectSessionSnapshot,
} from './ProjectSession'
import type {
  SharedProjectSessionHostPort,
  SharedProjectSessionRequest,
  SharedProjectSessionResponse,
} from './sharedProjectSessionProtocol'

export class SharedProjectSessionHost {
  readonly #session: ProjectSession
  readonly #ports = new Set<SharedProjectSessionHostPort>()
  readonly #unsubscribe: () => void

  constructor(initialProject: ProjectState) {
    this.#session = new ProjectSession(initialProject)
    this.#unsubscribe = this.#session.subscribe(() => {
      this.#broadcastSnapshot()
    })
  }

  connect(port: SharedProjectSessionHostPort): void {
    this.#ports.add(port)
    port.onmessage = (event) => this.#receive(port, event.data)
    port.start?.()
    this.#sendSnapshot(port)
  }

  dispose(): void {
    this.#unsubscribe()
    this.#session.dispose()
    for (const port of this.#ports) {
      port.onmessage = null
    }
    this.#ports.clear()
  }

  #receive(
    port: SharedProjectSessionHostPort,
    request: SharedProjectSessionRequest,
  ): void {
    try {
      switch (request.type) {
        case 'execute':
          this.#session.execute(request.label, request.command)
          return
        case 'undo':
          this.#session.undo()
          return
        case 'redo':
          this.#session.redo()
          return
        case 'new-project':
          this.#session.startNewProject(request.project)
          return
        case 'mark-saved':
          this.#session.markSaved()
          return
        case 'disconnect':
          port.onmessage = null
          this.#ports.delete(port)
      }
    } catch (error) {
      this.#post(port, {
        type: 'error',
        message: error instanceof Error ? error.message : 'Project command failed',
      })
    }
  }

  #broadcastSnapshot(): void {
    for (const port of [...this.#ports]) {
      this.#sendSnapshot(port)
    }
  }

  #sendSnapshot(port: SharedProjectSessionHostPort): void {
    this.#post(port, {
      type: 'snapshot',
      snapshot: this.#session.getSnapshot(),
    })
  }

  #post(
    port: SharedProjectSessionHostPort,
    response: SharedProjectSessionResponse,
  ): void {
    try {
      port.postMessage(response)
    } catch {
      port.onmessage = null
      this.#ports.delete(port)
    }
  }
}
