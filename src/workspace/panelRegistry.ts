import type { IJsonTabNode } from 'flexlayout-react'
import { createWorkspaceId } from './workspaceId'

export type WorkspacePanelType =
  | 'project'
  | 'character'
  | 'screen'
  | 'bitmap'
  | 'tilemap'
  | 'tileeditor'

interface PanelDefinition {
  readonly title: string
  readonly allowMultiple: boolean
  readonly preferredTabsetId: string
}

export const WORKSPACE_PANELS: Readonly<Record<WorkspacePanelType, PanelDefinition>> = {
  project: {
    title: 'Project',
    allowMultiple: false,
    preferredTabsetId: 'project-tool-tabset',
  },
  character: {
    title: 'Character editor',
    allowMultiple: true,
    preferredTabsetId: 'character-tool-tabset',
  },
  screen: {
    title: 'Screen editor',
    allowMultiple: false,
    preferredTabsetId: 'document-tabset',
  },
  bitmap: {
    title: 'Bitmap editor',
    allowMultiple: true,
    preferredTabsetId: 'document-tabset',
  },
  tilemap: {
    title: 'Tile map',
    allowMultiple: true,
    preferredTabsetId: 'document-tabset',
  },
  tileeditor: {
    title: 'Tile editor',
    allowMultiple: true,
    preferredTabsetId: 'character-tool-tabset',
  },
}

export const ADDABLE_WORKSPACE_PANEL_TYPES: readonly WorkspacePanelType[] = [
  'character',
  'tilemap',
  'tileeditor',
]

export function isWorkspacePanelType(value: string | undefined): value is WorkspacePanelType {
  return (
    value === 'project' ||
    value === 'character' ||
    value === 'screen' ||
    value === 'bitmap' ||
    value === 'tilemap' ||
    value === 'tileeditor'
  )
}

export function createPanelTab(
  type: WorkspacePanelType,
  config?: unknown,
  name = WORKSPACE_PANELS[type].title,
): IJsonTabNode {
  return {
    type: 'tab',
    id: createWorkspaceId(type),
    name,
    component: type,
    enableClose: WORKSPACE_PANELS[type].allowMultiple,
    enablePopout: true,
    ...(config === undefined ? {} : { config }),
  }
}
