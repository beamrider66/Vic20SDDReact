import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectAutosave } from '../../src/persistence/projectAutosave'
import {
  IndexedDbProjectRepository,
  MemoryProjectRepository,
  type ProjectRepository,
} from '../../src/persistence/projectRepository'

afterEach(() => {
  vi.useRealTimers()
})

describe('project persistence', () => {
  it('saves, loads, and removes a validated project in IndexedDB', async () => {
    const repository = new IndexedDbProjectRepository({
      databaseName: `vic20-test-${crypto.randomUUID()}`,
    })
    const project = createDefaultProject({ name: 'Indexed project' })
    project.registers.background = 12

    await repository.save('demo', project)
    expect(await repository.load('demo')).toEqual(project)
    await repository.remove('demo')
    expect(await repository.load('demo')).toBeUndefined()
    repository.close()
  })

  it('debounces project mutations and recovers the latest autosave', async () => {
    vi.useFakeTimers()
    const repository = new MemoryProjectRepository()
    const history = new ProjectHistory(createDefaultProject())
    const autosave = new ProjectAutosave(history, repository, {
      delayMilliseconds: 100,
    })

    history.execute('Set background', {
      type: 'register/set-colour',
      register: 'background',
      value: 4,
    })
    history.execute('Set auxiliary', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 13,
    })

    expect(await repository.load('autosave')).toBeUndefined()
    await vi.advanceTimersByTimeAsync(100)
    expect(await autosave.recover()).toMatchObject({
      registers: { background: 4, auxiliary: 13 },
    })
    autosave.dispose()
  })

  it('reports storage failures through the error boundary', async () => {
    vi.useFakeTimers()
    const failure = new Error('Storage unavailable')
    const repository: ProjectRepository = {
      load: async () => undefined,
      save: async () => Promise.reject(failure),
      remove: async () => undefined,
    }
    const onError = vi.fn()
    const history = new ProjectHistory(createDefaultProject())
    const autosave = new ProjectAutosave(history, repository, {
      delayMilliseconds: 10,
      onError,
    })

    history.execute('Rename', { type: 'project/rename', name: 'Changed' })
    await vi.advanceTimersByTimeAsync(10)

    expect(onError).toHaveBeenCalledWith(failure)
    autosave.dispose()
  })

  it('retries after a failed autosave instead of poisoning later writes', async () => {
    vi.useFakeTimers()
    let attempts = 0
    let savedBackground: number | undefined
    const repository: ProjectRepository = {
      load: async () => undefined,
      save: async (_projectId, project) => {
        attempts += 1
        if (attempts === 1) {
          throw new Error('First write failed')
        }
        savedBackground = project.registers.background
      },
      remove: async () => undefined,
    }
    const history = new ProjectHistory(createDefaultProject())
    const autosave = new ProjectAutosave(history, repository, {
      delayMilliseconds: 10,
      onError: () => undefined,
    })

    history.execute('First change', {
      type: 'register/set-colour',
      register: 'background',
      value: 3,
    })
    await vi.advanceTimersByTimeAsync(10)
    history.execute('Second change', {
      type: 'register/set-colour',
      register: 'background',
      value: 5,
    })
    await vi.advanceTimersByTimeAsync(10)

    expect(attempts).toBe(2)
    expect(savedBackground).toBe(5)
    autosave.dispose()
  })
})
