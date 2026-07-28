import type { ProjectCommand } from '../domain/commands'
import {
  ProjectHistory,
  type HistoryStatus,
  type ProjectHistoryOptions,
} from '../domain/history'
import type { ProjectSnapshot, ProjectState } from '../domain/types'

export interface ProjectSessionSnapshot {
  readonly project: ProjectSnapshot
  readonly history: HistoryStatus
  readonly revision: number
}

export type SessionListener = () => void

export interface ProjectSessionApi {
  readonly getSnapshot: () => ProjectSessionSnapshot
  readonly subscribe: (listener: SessionListener) => () => void
  execute(label: string, command: ProjectCommand): boolean
  undo(): boolean
  redo(): boolean
  dispose(): void
}

export class ProjectSession implements ProjectSessionApi {
  readonly history: ProjectHistory
  readonly #listeners = new Set<SessionListener>()
  readonly #unsubscribeHistory: () => void
  #snapshot: ProjectSessionSnapshot

  constructor(initialProject: ProjectState, options: ProjectHistoryOptions = {}) {
    this.history = new ProjectHistory(initialProject, options)
    this.#snapshot = {
      project: this.history.project,
      history: this.history.status,
      revision: 0,
    }
    this.#unsubscribeHistory = this.history.subscribe((project, status) => {
      this.#snapshot = {
        project,
        history: status,
        revision: this.#snapshot.revision + 1,
      }
      for (const listener of this.#listeners) {
        listener()
      }
    })
  }

  readonly getSnapshot = (): ProjectSessionSnapshot => this.#snapshot

  readonly subscribe = (listener: SessionListener): (() => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  execute(label: string, command: ProjectCommand): boolean {
    return this.history.execute(label, command)
  }

  undo(): boolean {
    return this.history.undo()
  }

  redo(): boolean {
    return this.history.redo()
  }

  dispose(): void {
    this.#unsubscribeHistory()
    this.#listeners.clear()
  }
}
