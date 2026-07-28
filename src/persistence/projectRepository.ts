import type { ProjectSnapshot, ProjectState } from '../domain/types'
import { parseProjectFile, serializeProjectFile } from '../io/native/projectFile'

export interface ProjectRepository {
  load(projectId: string): Promise<ProjectState | undefined>
  save(projectId: string, project: ProjectSnapshot): Promise<void>
  remove(projectId: string): Promise<void>
}

interface StoredProjectRecord {
  readonly projectId: string
  readonly savedAt: string
  readonly contents: string
}

export interface IndexedDbProjectRepositoryOptions {
  readonly databaseName?: string
  readonly storeName?: string
}

export class IndexedDbProjectRepository implements ProjectRepository {
  readonly #databaseName: string
  readonly #storeName: string
  #databasePromise: Promise<IDBDatabase> | undefined

  constructor(options: IndexedDbProjectRepositoryOptions = {}) {
    this.#databaseName = options.databaseName ?? 'vic20-sdd-react'
    this.#storeName = options.storeName ?? 'projects'
  }

  async load(projectId: string): Promise<ProjectState | undefined> {
    const database = await this.#open()
    const record = await new Promise<StoredProjectRecord | undefined>((resolve, reject) => {
      const transaction = database.transaction(this.#storeName, 'readonly')
      const request = transaction.objectStore(this.#storeName).get(projectId)
      request.onsuccess = () => resolve(request.result as StoredProjectRecord | undefined)
      request.onerror = () => reject(request.error ?? new Error('Unable to read autosave'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Read transaction aborted'))
    })

    return record === undefined ? undefined : parseProjectFile(record.contents)
  }

  async save(projectId: string, project: ProjectSnapshot): Promise<void> {
    const database = await this.#open()
    const record: StoredProjectRecord = {
      projectId,
      savedAt: new Date().toISOString(),
      contents: serializeProjectFile(project),
    }

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(this.#storeName, 'readwrite')
      transaction.objectStore(this.#storeName).put(record)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Unable to save project'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Save transaction aborted'))
    })
  }

  async remove(projectId: string): Promise<void> {
    const database = await this.#open()
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(this.#storeName, 'readwrite')
      transaction.objectStore(this.#storeName).delete(projectId)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Unable to remove project'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Remove transaction aborted'))
    })
  }

  close(): void {
    if (this.#databasePromise !== undefined) {
      void this.#databasePromise.then((database) => database.close())
      this.#databasePromise = undefined
    }
  }

  #open(): Promise<IDBDatabase> {
    this.#databasePromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.#databaseName, 1)

      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(this.#storeName)) {
          database.createObjectStore(this.#storeName, { keyPath: 'projectId' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('Unable to open project database'))
      request.onblocked = () => reject(new Error('Project database upgrade was blocked'))
    })

    return this.#databasePromise
  }
}

export class MemoryProjectRepository implements ProjectRepository {
  readonly #projects = new Map<string, string>()

  async load(projectId: string): Promise<ProjectState | undefined> {
    const contents = this.#projects.get(projectId)
    return contents === undefined ? undefined : parseProjectFile(contents)
  }

  async save(projectId: string, project: ProjectSnapshot): Promise<void> {
    this.#projects.set(projectId, serializeProjectFile(project))
  }

  async remove(projectId: string): Promise<void> {
    this.#projects.delete(projectId)
  }
}
