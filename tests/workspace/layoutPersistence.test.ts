import { Actions, DockLocation, TabNode } from 'flexlayout-react'
import { describe, expect, it } from 'vitest'
import {
  WORKSPACE_LAYOUT_STORAGE_KEY,
  ADDABLE_WORKSPACE_PANEL_TYPES,
  loadWorkspaceModel,
  resetWorkspaceModel,
  saveWorkspaceModel,
  type WorkspaceLayoutStorage,
} from '../../src/workspace'

class MemoryStorage implements WorkspaceLayoutStorage {
  readonly values = new Map<string, string>()

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }
}

describe('workspace layout persistence', () => {
  it('saves panel layout independently and restores it', () => {
    const storage = new MemoryStorage()
    const model = loadWorkspaceModel(storage)
    model.doAction(Actions.renameTab('registers-primary', 'Colours on monitor two'))

    saveWorkspaceModel(storage, model)
    const restored = loadWorkspaceModel(storage)
    const restoredNode = restored.getNodeById('registers-primary')

    expect(restoredNode).toBeInstanceOf(TabNode)
    expect((restoredNode as TabNode).getName()).toBe('Colours on monitor two')
  })

  it('falls back safely for corrupt layout data and can reset it', () => {
    const storage = new MemoryStorage()
    storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, '{broken')

    expect(loadWorkspaceModel(storage).getNodeById('project-primary')).toBeDefined()
    const reset = resetWorkspaceModel(storage)
    expect(storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY)).toBeNull()
    expect(reset.getNodeById('registers-primary')).toBeDefined()
    expect(reset.getNodeById('character-primary')).toBeDefined()
    expect(reset.getNodeById('screen-primary')).toBeDefined()
  })

  it('enforces the VIC register panel as a non-closeable singleton', () => {
    const storage = new MemoryStorage()
    const model = loadWorkspaceModel(storage)
    const registerNode = model.getNodeById('registers-primary')

    expect(registerNode).toBeInstanceOf(TabNode)
    expect((registerNode as TabNode).isEnableClose()).toBe(false)
    expect(ADDABLE_WORKSPACE_PANEL_TYPES).not.toContain('registers')

    model.doAction(Actions.addTab(
      {
        type: 'tab',
        id: 'registers-duplicate',
        name: 'Duplicate registers',
        component: 'registers',
        enableClose: false,
      },
      'project-tool-tabset',
      DockLocation.CENTER,
      -1,
    ))
    saveWorkspaceModel(storage, model)

    const restored = loadWorkspaceModel(storage)
    expect(restored.getNodeById('registers-primary')).toBeDefined()
    expect(restored.getNodeById('registers-duplicate')).toBeUndefined()
  })

  it('starts with separate document and tool panes', () => {
    const model = loadWorkspaceModel(new MemoryStorage())
    const screen = model.getNodeById('screen-primary')
    const character = model.getNodeById('character-primary')

    expect(screen).toBeInstanceOf(TabNode)
    expect(character).toBeInstanceOf(TabNode)
    expect((screen as TabNode).getParent()?.getId()).toBe('document-tabset')
    expect((character as TabNode).getParent()?.getId()).toBe(
      'character-tool-tabset',
    )
  })
})
