import { Actions, DockLocation, TabNode } from 'flexlayout-react'
import { describe, expect, it } from 'vitest'
import {
  WORKSPACE_LAYOUT_STORAGE_KEY,
  ADDABLE_WORKSPACE_PANEL_TYPES,
  WORKSPACE_PANELS,
  createPanelTab,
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
    model.doAction(Actions.renameTab('character-primary', 'Characters on monitor two'))

    saveWorkspaceModel(storage, model)
    const restored = loadWorkspaceModel(storage)
    const restoredNode = restored.getNodeById('character-primary')

    expect(restoredNode).toBeInstanceOf(TabNode)
    expect((restoredNode as TabNode).getName()).toBe('Characters on monitor two')
  })

  it('falls back safely for corrupt layout data and can reset it', () => {
    const storage = new MemoryStorage()
    storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, '{broken')

    expect(loadWorkspaceModel(storage).getNodeById('project-primary')).toBeDefined()
    const reset = resetWorkspaceModel(storage)
    expect(storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY)).toBeNull()
    expect(reset.getNodeById('registers-primary')).toBeUndefined()
    expect(reset.getNodeById('character-primary')).toBeDefined()
    expect(reset.getNodeById('screen-primary')).toBeDefined()
  })

  it('enforces the Screen document as a non-closeable singleton', () => {
    const storage = new MemoryStorage()
    const model = loadWorkspaceModel(storage)
    const screenNode = model.getNodeById('screen-primary')

    expect(screenNode).toBeInstanceOf(TabNode)
    expect((screenNode as TabNode).isEnableClose()).toBe(false)
    expect(ADDABLE_WORKSPACE_PANEL_TYPES).not.toContain('screen')

    model.doAction(Actions.addTab(
      {
        type: 'tab',
        id: 'screen-duplicate',
        name: 'Duplicate screen',
        component: 'screen',
        enableClose: false,
      },
      'document-tabset',
      DockLocation.CENTER,
      -1,
    ))
    saveWorkspaceModel(storage, model)

    const restored = loadWorkspaceModel(storage)
    expect(restored.getNodeById('screen-primary')).toBeDefined()
    expect(restored.getNodeById('screen-duplicate')).toBeUndefined()
  })

  it('keeps one non-closeable Project pane instead of offering Add Project', () => {
    const storage = new MemoryStorage()
    const model = loadWorkspaceModel(storage)
    const projectNode = model.getNodeById('project-primary')

    expect(projectNode).toBeInstanceOf(TabNode)
    expect((projectNode as TabNode).isEnableClose()).toBe(false)
    expect(ADDABLE_WORKSPACE_PANEL_TYPES).not.toContain('project')

    model.doAction(Actions.addTab(
      {
        type: 'tab',
        id: 'project-duplicate',
        name: 'Duplicate project pane',
        component: 'project',
        enableClose: true,
      },
      'project-tool-tabset',
      DockLocation.CENTER,
      -1,
    ))
    saveWorkspaceModel(storage, model)

    const restored = loadWorkspaceModel(storage)
    expect(restored.getNodeById('project-primary')).toBeDefined()
    expect(restored.getNodeById('project-duplicate')).toBeUndefined()
  })

  it('makes added tile map and tile editor instances closeable', () => {
    // Both tile panels allow multiple instances, so each added instance must be
    // closeable (unlike the singleton Screen/Project panes).
    for (const type of ['tilemap', 'tileeditor'] as const) {
      expect(WORKSPACE_PANELS[type].allowMultiple).toBe(true)
      expect(ADDABLE_WORKSPACE_PANEL_TYPES).toContain(type)

      const tab = createPanelTab(type)
      expect(tab.enableClose).toBe(true)
    }
    expect(WORKSPACE_PANELS.tilemap.preferredTabsetId).toBe('document-tabset')
    expect(WORKSPACE_PANELS.tileeditor.preferredTabsetId).toBe(
      'character-tool-tabset',
    )
  })

  it('keeps tile panels hidden in the default workspace', () => {
    const model = loadWorkspaceModel(new MemoryStorage())

    expect(model.getNodeById('tilemap-primary')).toBeUndefined()
    expect(model.getNodeById('tileeditor-primary')).toBeUndefined()
    expect(ADDABLE_WORKSPACE_PANEL_TYPES).toContain('tilemap')
    expect(ADDABLE_WORKSPACE_PANEL_TYPES).toContain('tileeditor')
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
    expect((character as TabNode).isEnableClose()).toBe(false)
    expect(ADDABLE_WORKSPACE_PANEL_TYPES).toContain('character')
    expect(createPanelTab('character').enableClose).toBe(true)
    const bitmap = createPanelTab(
      'bitmap',
      { screenId: 'screen-0', firstRow: 0, lastRow: 1, firstColumn: 0, lastColumn: 1 },
      'Bitmap 2×2',
    )
    expect(bitmap.enableClose).toBe(true)
    expect(bitmap.enablePopout).toBe(true)
    expect(bitmap.config).toEqual({
      screenId: 'screen-0',
      firstRow: 0,
      lastRow: 1,
      firstColumn: 0,
      lastColumn: 1,
    })
  })
})
