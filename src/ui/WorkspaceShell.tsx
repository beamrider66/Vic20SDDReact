import {
  useCallback,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
} from 'react'
import {
  Layout,
  Model,
  TabNode,
  type ILayoutApi,
} from 'flexlayout-react'
import {
  ADDABLE_WORKSPACE_PANEL_TYPES,
  WORKSPACE_PANELS,
  createPanelTab,
  createWorkspaceId,
  isPointOutsideBrowserWindow,
  isWorkspacePanelType,
  loadWorkspaceModel,
  resetWorkspaceModel,
  saveWorkspaceModel,
  tabIdFromDragTarget,
  tearOutTab,
  type WorkspacePanelType,
} from '../workspace'
import { ProjectPanel } from './panels/ProjectPanel'
import { CharacterPanel } from './panels/CharacterPanel'
import { ScreenPanel } from './panels/ScreenPanel'
import { BitmapPanel } from './panels/BitmapPanel'
import { TileMapPanel } from './panels/TileMapPanel'
import { TileEditorPanel } from './panels/TileEditorPanel'
import type { BitmapEditorConfig } from './bitmap/bitmapSelection'
import { GlobalRegisterRuler } from './GlobalRegisterRuler'
import { HistoryControls } from './HistoryControls'
import { ProjectMenu } from './ProjectMenu'
import { HelpButton } from './Help'

export function WorkspaceShell() {
  const layoutRef = useRef<ILayoutApi>(null)
  const draggedTabIdRef = useRef<string | undefined>(undefined)
  const [model, setModel] = useState(() => loadWorkspaceModel(window.localStorage))

  const startTabDrag = (event: ReactDragEvent<HTMLDivElement>) => {
    const tabId = tabIdFromDragTarget(event.target)
    const node = tabId === undefined ? undefined : model.getNodeById(tabId)
    draggedTabIdRef.current = node instanceof TabNode &&
      node.isEnableDrag() &&
      node.isEnablePopout()
      ? tabId
      : undefined
  }

  const finishTabDrag = (event: ReactDragEvent<HTMLDivElement>) => {
    const tabId = draggedTabIdRef.current
    draggedTabIdRef.current = undefined
    if (tabId === undefined || event.dataTransfer.dropEffect !== 'none') {
      return
    }

    const sourceWindow = (event.target as HTMLElement | null)
      ?.ownerDocument.defaultView
    if (
      sourceWindow === undefined ||
      sourceWindow === null ||
      !isPointOutsideBrowserWindow(event, sourceWindow)
    ) {
      return
    }

    const tabsetId = createWorkspaceId('tearout')
    tearOutTab(model, tabId, event, tabsetId)
  }

  const addPanel = (type: WorkspacePanelType) => {
    const tab = createPanelTab(type)
    const preferredTabset = model.getNodeById(
      WORKSPACE_PANELS[type].preferredTabsetId,
    )
    const added = preferredTabset === undefined
      ? layoutRef.current?.addTabToActiveTabSet(tab)
      : layoutRef.current?.addTabToTabSet(preferredTabset.getId(), tab)
    if (added === undefined) {
      const target = model.getFirstTabSet()
      if (target !== undefined) {
        layoutRef.current?.addTabToTabSet(target.getId(), tab)
      }
    }
  }

  const openBitmapEditor = useCallback((config: BitmapEditorConfig) => {
    const columns = config.lastColumn - config.firstColumn + 1
    const rows = config.lastRow - config.firstRow + 1
    const tab = createPanelTab('bitmap', config, `Bitmap ${columns}×${rows}`)
    const preferredTabset = model.getNodeById(
      WORKSPACE_PANELS.bitmap.preferredTabsetId,
    )
    const added = preferredTabset === undefined
      ? layoutRef.current?.addTabToActiveTabSet(tab)
      : layoutRef.current?.addTabToTabSet(preferredTabset.getId(), tab)
    if (added === undefined) {
      const target = model.getFirstTabSet()
      if (target !== undefined) {
        layoutRef.current?.addTabToTabSet(target.getId(), tab)
      }
    }
  }, [model])

  const factory = useCallback((node: TabNode) => {
    const type = node.getComponent()
    if (!isWorkspacePanelType(type)) {
      return <div className="unknown-panel">Unknown panel type: {String(type)}</div>
    }
    if (type === 'project') {
      return <ProjectPanel instanceId={node.getId()} />
    }
    if (type === 'character') {
      return (
        <CharacterPanel
          instanceId={node.getId()}
          canSyncToScreen={node.getId() === 'character-primary'}
        />
      )
    }
    if (type === 'bitmap') {
      return <BitmapPanel config={node.getConfig()} />
    }
    if (type === 'tilemap') {
      return <TileMapPanel instanceId={node.getId()} />
    }
    if (type === 'tileeditor') {
      return <TileEditorPanel instanceId={node.getId()} />
    }
    return (
      <ScreenPanel
        instanceId={node.getId()}
        onEditSelectionAsBitmap={openBitmapEditor}
      />
    )
  }, [openBitmapEditor])

  const resetLayout = () => {
    setModel(resetWorkspaceModel(window.localStorage))
  }

  return (
    <main className="workspace-shell">
      <header className="workspace-toolbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">V20</span>
          <div>
            <strong>Vic 20 Screen Designer</strong>
            <span>Drag tabs out for another window</span>
          </div>
        </div>
        <GlobalRegisterRuler />
        <HistoryControls />
        <div className="panel-actions" aria-label="Workspace commands">
          <ProjectMenu />
          {ADDABLE_WORKSPACE_PANEL_TYPES.map((type) => (
            <button
              type="button"
              key={type}
              title={`Open another ${WORKSPACE_PANELS[type].title} panel`}
              onClick={() => addPanel(type)}
            >
              Add {WORKSPACE_PANELS[type].title}
            </button>
          ))}
          <button
            type="button"
            className="secondary"
            title="Restore the default workspace panel arrangement"
            onClick={resetLayout}
          >
            Reset layout
          </button>
          <HelpButton />
        </div>
      </header>
      <div
        className="layout-host"
        onDragStartCapture={startTabDrag}
        onDragEnd={finishTabDrag}
      >
        <Layout
          ref={layoutRef}
          model={model}
          factory={factory}
          popoutURL="popout.html"
          popoutWindowName="Vic20SDD"
          onModelChange={(changedModel: Model) => {
            saveWorkspaceModel(window.localStorage, changedModel)
          }}
        />
      </div>
    </main>
  )
}
