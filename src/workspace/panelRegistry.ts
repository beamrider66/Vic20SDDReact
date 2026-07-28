import type { IJsonTabNode } from 'flexlayout-react'

export type WorkspacePanelType = 'project' | 'character' | 'screen'

interface PanelDefinition {
  readonly title: string
  readonly allowMultiple: boolean
  readonly preferredTabsetId: string
}

export const WORKSPACE_PANELS: Readonly<Record<WorkspacePanelType, PanelDefinition>> = {
  project: {
    title: 'Project',
    allowMultiple: true,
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
}

export const ADDABLE_WORKSPACE_PANEL_TYPES: readonly WorkspacePanelType[] = [
  'project',
  'character',
]

export function isWorkspacePanelType(value: string | undefined): value is WorkspacePanelType {
  return (
    value === 'project' ||
    value === 'character' ||
    value === 'screen'
  )
}

export function createPanelTab(type: WorkspacePanelType): IJsonTabNode {
  return {
    type: 'tab',
    id: `${type}-${crypto.randomUUID()}`,
    name: WORKSPACE_PANELS[type].title,
    component: type,
    enableClose: WORKSPACE_PANELS[type].allowMultiple,
    enablePopout: true,
  }
}
