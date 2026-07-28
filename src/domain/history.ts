import {
  applyPatches,
  enablePatches,
  freeze,
  produceWithPatches,
  type Patch,
} from 'immer'
import { mutateProject, type ProjectCommand } from './commands'
import type { ProjectSnapshot, ProjectState } from './types'
import { assertValidProject } from './validation'

enablePatches()

export interface HistoryEntry {
  readonly label: string
  readonly patches: readonly Patch[]
  readonly inversePatches: readonly Patch[]
}

export interface HistoryStatus {
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly undoLabel?: string
  readonly redoLabel?: string
}

export type ProjectListener = (project: ProjectSnapshot, status: HistoryStatus) => void

export class ProjectHistory {
  #project: ProjectState
  readonly #undoStack: HistoryEntry[] = []
  readonly #redoStack: HistoryEntry[] = []
  readonly #listeners = new Set<ProjectListener>()

  constructor(initialProject: ProjectState) {
    assertValidProject(initialProject)
    this.#project = freeze(structuredClone(initialProject), true)
  }

  get project(): ProjectSnapshot {
    return this.#project
  }

  get status(): HistoryStatus {
    const undoLabel = this.#undoStack.at(-1)?.label
    const redoLabel = this.#redoStack.at(-1)?.label
    return {
      canUndo: undoLabel !== undefined,
      canRedo: redoLabel !== undefined,
      ...(undoLabel === undefined ? {} : { undoLabel }),
      ...(redoLabel === undefined ? {} : { redoLabel }),
    }
  }

  execute(label: string, command: ProjectCommand): boolean {
    const [nextProject, patches, inversePatches] = produceWithPatches(
      this.#project,
      (draft) => mutateProject(draft, command),
    )
    assertValidProject(nextProject)

    if (patches.length === 0) {
      return false
    }

    this.#project = nextProject
    this.#undoStack.push({ label, patches, inversePatches })
    this.#redoStack.length = 0
    this.#emit()
    return true
  }

  undo(): boolean {
    const entry = this.#undoStack.pop()
    if (entry === undefined) {
      return false
    }

    this.#project = applyPatches(this.#project, entry.inversePatches)
    assertValidProject(this.#project)
    this.#redoStack.push(entry)
    this.#emit()
    return true
  }

  redo(): boolean {
    const entry = this.#redoStack.pop()
    if (entry === undefined) {
      return false
    }

    this.#project = applyPatches(this.#project, entry.patches)
    assertValidProject(this.#project)
    this.#undoStack.push(entry)
    this.#emit()
    return true
  }

  subscribe(listener: ProjectListener): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  #emit(): void {
    const status = this.status
    for (const listener of this.#listeners) {
      listener(this.#project, status)
    }
  }
}
