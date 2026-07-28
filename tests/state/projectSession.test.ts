import { describe, expect, it, vi } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSession } from '../../src/state/ProjectSession'

describe('React project session adapter', () => {
  it('publishes stable snapshots only after meaningful commands', () => {
    const session = new ProjectSession(createDefaultProject())
    const listener = vi.fn()
    session.subscribe(listener)
    const initial = session.getSnapshot()

    expect(
      session.execute('No change', {
        type: 'register/set-colour',
        register: 'auxiliary',
        value: 2,
      }),
    ).toBe(false)
    expect(session.getSnapshot()).toBe(initial)
    expect(listener).not.toHaveBeenCalled()

    session.execute('Change AUX', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 9,
    })
    expect(session.getSnapshot()).not.toBe(initial)
    expect(session.getSnapshot()).toMatchObject({
      revision: 1,
      project: { registers: { auxiliary: 9 } },
    })
    expect(listener).toHaveBeenCalledTimes(1)
    session.dispose()
  })

  it('publishes undo and redo through the same shared subscription', () => {
    const session = new ProjectSession(createDefaultProject())
    const listener = vi.fn()
    session.subscribe(listener)
    session.execute('Change BG', {
      type: 'register/set-colour',
      register: 'background',
      value: 6,
    })
    session.undo()
    session.redo()

    expect(listener).toHaveBeenCalledTimes(3)
    expect(session.getSnapshot().project.registers.background).toBe(6)
    session.dispose()
  })

  it('publishes a new document epoch and clears history for a new project', () => {
    const session = new ProjectSession(createDefaultProject())
    session.execute('Change AUX', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 9,
    })

    session.startNewProject(createDefaultProject({ name: 'Fresh project' }))

    expect(session.getSnapshot()).toMatchObject({
      documentEpoch: 1,
      isDirty: false,
      project: { name: 'Fresh project' },
      history: { canUndo: false, canRedo: false },
    })
    session.dispose()
  })

  it('publishes the shared dirty state when a project is saved', () => {
    const session = new ProjectSession(createDefaultProject())
    session.execute('Change AUX', {
      type: 'register/set-colour',
      register: 'auxiliary',
      value: 9,
    })
    expect(session.getSnapshot().isDirty).toBe(true)

    session.markSaved()

    expect(session.getSnapshot().isDirty).toBe(false)
    session.dispose()
  })
})
