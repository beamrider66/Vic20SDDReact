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
  readonly estimatedBytes: number
  readonly beforeStateId: number
  readonly afterStateId: number
}

export interface ProjectHistoryOptions {
  readonly maxEntries?: number
  readonly maxEstimatedBytes?: number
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
  readonly #maxEntries: number
  readonly #maxEstimatedBytes: number
  #estimatedBytes = 0
  #nextStateId = 1
  #currentStateId = 0
  #cleanStateId = 0

  constructor(initialProject: ProjectState, options: ProjectHistoryOptions = {}) {
    assertValidProject(initialProject)
    this.#maxEntries = options.maxEntries ?? 500
    this.#maxEstimatedBytes = options.maxEstimatedBytes ?? 8 * 1024 * 1024
    if (!Number.isInteger(this.#maxEntries) || this.#maxEntries < 1) {
      throw new RangeError('History maxEntries must be a positive integer')
    }
    if (
      !Number.isFinite(this.#maxEstimatedBytes) ||
      this.#maxEstimatedBytes < 1
    ) {
      throw new RangeError('History maxEstimatedBytes must be positive')
    }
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

  get isDirty(): boolean {
    return this.#currentStateId !== this.#cleanStateId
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

    const beforeStateId = this.#currentStateId
    const afterStateId = this.#nextStateId
    this.#nextStateId += 1
    this.#currentStateId = afterStateId
    this.#project = nextProject
    this.#clearRedo()
    const estimatedBytes = JSON.stringify([patches, inversePatches]).length * 2
    this.#undoStack.push({
      label,
      patches,
      inversePatches,
      estimatedBytes,
      beforeStateId,
      afterStateId,
    })
    this.#estimatedBytes += estimatedBytes
    this.#trimHistory()
    this.#emit()
    return true
  }

  undo(): boolean {
    const entry = this.#undoStack.pop()
    if (entry === undefined) {
      return false
    }

    this.#project = applyPatches(this.#project, entry.inversePatches)
    this.#currentStateId = entry.beforeStateId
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
    this.#currentStateId = entry.afterStateId
    assertValidProject(this.#project)
    this.#undoStack.push(entry)
    this.#emit()
    return true
  }

  reset(project: ProjectState): void {
    assertValidProject(project)
    this.#project = freeze(structuredClone(project), true)
    this.#undoStack.length = 0
    this.#redoStack.length = 0
    this.#estimatedBytes = 0
    this.#currentStateId = this.#nextStateId
    this.#cleanStateId = this.#currentStateId
    this.#nextStateId += 1
    this.#emit()
  }

  markClean(): boolean {
    if (!this.isDirty) {
      return false
    }
    this.#cleanStateId = this.#currentStateId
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

  #clearRedo(): void {
    for (const entry of this.#redoStack) {
      this.#estimatedBytes -= entry.estimatedBytes
    }
    this.#redoStack.length = 0
  }

  #trimHistory(): void {
    while (
      this.#undoStack.length > 1 &&
      (this.#undoStack.length > this.#maxEntries ||
        this.#estimatedBytes > this.#maxEstimatedBytes)
    ) {
      const removed = this.#undoStack.shift()
      if (removed !== undefined) {
        this.#estimatedBytes -= removed.estimatedBytes
      }
    }
  }
}
