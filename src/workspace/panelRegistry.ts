import type { IJsonTabNode } from 'flexlayout-react'

export type WorkspacePanelType = 'project' | 'registers' | 'character'

interface PanelDefinition {
  readonly title: string
}

export const WORKSPACE_PANELS: Readonly<Record<WorkspacePanelType, PanelDefinition>> = {
  project: { title: 'Project' },
  registers: { title: 'VIC registers' },
  character: { title: 'Character editor' },
}

export function isWorkspacePanelType(value: string | undefined): value is WorkspacePanelType {
  return value === 'project' || value === 'registers' || value === 'character'
}

export function createPanelTab(type: WorkspacePanelType): IJsonTabNode {
  return {
    type: 'tab',
    id: `${type}-${crypto.randomUUID()}`,
    name: WORKSPACE_PANELS[type].title,
    component: type,
    enablePopout: true,
  }
}
