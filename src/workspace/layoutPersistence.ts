import { Model, TabNode, type IJsonModel } from 'flexlayout-react'

export const WORKSPACE_LAYOUT_STORAGE_KEY = 'vic20-sdd.workspace-layout'
export const WORKSPACE_LAYOUT_SCHEMA_VERSION = 4 as const

export interface WorkspaceLayoutStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface WorkspaceLayoutEnvelope {
  readonly schemaVersion: typeof WORKSPACE_LAYOUT_SCHEMA_VERSION
  readonly layout: IJsonModel
}

export const DEFAULT_WORKSPACE_LAYOUT: IJsonModel = {
  global: {
    tabEnableClose: true,
    tabEnablePopout: true,
    tabEnablePopoutIcon: true,
    tabEnableRename: true,
  },
  borders: [],
  layout: {
    type: 'row',
    children: [
      {
        type: 'tabset',
        id: 'document-tabset',
        weight: 65,
        selected: 0,
        children: [
          {
            type: 'tab',
            id: 'screen-primary',
            name: 'Screen editor',
            component: 'screen',
            enableClose: false,
            enablePopout: true,
          },
        ],
      },
      {
        type: 'row',
        id: 'tool-column',
        weight: 35,
        children: [
          {
            type: 'tabset',
            id: 'character-tool-tabset',
            weight: 68,
            selected: 0,
            children: [
              {
                type: 'tab',
                id: 'character-primary',
                name: 'Character editor',
                component: 'character',
                enablePopout: true,
              },
            ],
          },
          {
            type: 'tabset',
            id: 'project-tool-tabset',
            weight: 32,
            selected: 0,
            children: [
              {
                type: 'tab',
                id: 'project-primary',
                name: 'Project',
                component: 'project',
                enableClose: false,
                enablePopout: true,
              },
            ],
          },
        ],
      },
    ],
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasValidSingletonPanels(model: Model): boolean {
  let screenPanels = 0
  let screenPanelCanClose = false
  model.visitNodes((node) => {
    if (node instanceof TabNode && node.getComponent() === 'screen') {
      screenPanels += 1
      screenPanelCanClose ||= node.isEnableClose()
    }
  })
  return screenPanels === 1 && !screenPanelCanClose
}

export function loadWorkspaceModel(storage: WorkspaceLayoutStorage): Model {
  const stored = storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY)
  if (stored === null) {
    return Model.fromJson(DEFAULT_WORKSPACE_LAYOUT)
  }

  try {
    const envelope: unknown = JSON.parse(stored)
    if (
      !isRecord(envelope) ||
      envelope.schemaVersion !== WORKSPACE_LAYOUT_SCHEMA_VERSION ||
      !isRecord(envelope.layout)
    ) {
      return Model.fromJson(DEFAULT_WORKSPACE_LAYOUT)
    }
    const model = Model.fromJson(envelope.layout as unknown as IJsonModel)
    return hasValidSingletonPanels(model)
      ? model
      : Model.fromJson(DEFAULT_WORKSPACE_LAYOUT)
  } catch {
    return Model.fromJson(DEFAULT_WORKSPACE_LAYOUT)
  }
}

export function saveWorkspaceModel(
  storage: WorkspaceLayoutStorage,
  model: Model,
): void {
  const envelope: WorkspaceLayoutEnvelope = {
    schemaVersion: WORKSPACE_LAYOUT_SCHEMA_VERSION,
    layout: model.toJson(),
  }
  storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify(envelope))
}

export function resetWorkspaceModel(storage: WorkspaceLayoutStorage): Model {
  storage.removeItem(WORKSPACE_LAYOUT_STORAGE_KEY)
  return Model.fromJson(DEFAULT_WORKSPACE_LAYOUT)
}
