import type { ProjectHistory } from '../domain/history'
import type { ProjectRepository } from './projectRepository'

export interface ProjectAutosaveOptions {
  readonly projectId?: string
  readonly delayMilliseconds?: number
  readonly onError?: (error: unknown) => void
}

export class ProjectAutosave {
  readonly #history: ProjectHistory
  readonly #repository: ProjectRepository
  readonly #projectId: string
  readonly #delayMilliseconds: number
  readonly #onError: ((error: unknown) => void) | undefined
  readonly #unsubscribe: () => void
  #timer: ReturnType<typeof setTimeout> | undefined
  #saveChain: Promise<void> = Promise.resolve()
  #dirty = false

  constructor(
    history: ProjectHistory,
    repository: ProjectRepository,
    options: ProjectAutosaveOptions = {},
  ) {
    this.#history = history
    this.#repository = repository
    this.#projectId = options.projectId ?? 'autosave'
    this.#delayMilliseconds = options.delayMilliseconds ?? 500
    this.#onError = options.onError
    this.#unsubscribe = history.subscribe(() => this.#schedule())
  }

  async recover(): Promise<Awaited<ReturnType<ProjectRepository['load']>>> {
    return this.#repository.load(this.#projectId)
  }

  async flush(): Promise<void> {
    if (this.#timer !== undefined) {
      clearTimeout(this.#timer)
      this.#timer = undefined
    }

    if (this.#dirty) {
      this.#dirty = false
      const project = this.#history.project
      this.#saveChain = this.#saveChain
        .catch(() => {
          // A previous failed write must not permanently poison later autosaves.
        })
        .then(() => this.#repository.save(this.#projectId, project))
    }

    try {
      await this.#saveChain
    } catch (error) {
      this.#onError?.(error)
      throw error
    }
  }

  dispose(): void {
    this.#unsubscribe()
    if (this.#timer !== undefined) {
      clearTimeout(this.#timer)
      this.#timer = undefined
    }
  }

  #schedule(): void {
    this.#dirty = true
    if (this.#timer !== undefined) {
      clearTimeout(this.#timer)
    }
    this.#timer = setTimeout(() => {
      this.#timer = undefined
      void this.flush().catch(() => {
        // flush reports through onError; timer callbacks must not leak an
        // unhandled rejection into the application.
      })
    }, this.#delayMilliseconds)
  }
}
