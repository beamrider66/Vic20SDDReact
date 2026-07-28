import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { decodeColourCell } from '../../domain/colour'
import { getHardwareProfile } from '../../hardware'
import {
  clampScreenViewport,
  drawScreenViewport,
  MAX_SCREEN_VIEWPORT_COLUMNS,
  MAX_SCREEN_VIEWPORT_ROWS,
  screenCellAtCanvasPoint,
} from '../../rendering'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { HistoryControls } from '../HistoryControls'
import { VicRegisterControls } from '../VicRegisterControls'
import { useEditorTools } from '../../state/EditorToolsContext'

export function ScreenPanel({ instanceId }: { readonly instanceId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const tools = useEditorTools()
  const hardware = getHardwareProfile(project.target.hardware)
  const [screenIndex, setScreenIndex] = useState(0)
  const [viewportColumn, setViewportColumn] = useState(0)
  const [viewportRow, setViewportRow] = useState(0)
  const [viewportColumns, setViewportColumns] = useState(
    Math.min(hardware.defaultScreen.columns, project.target.columns),
  )
  const [viewportRows, setViewportRows] = useState(
    Math.min(hardware.defaultScreen.rows, project.target.rows),
  )
  const [zoom, setZoom] = useState(2)
  const [showGrid, setShowGrid] = useState(true)
  const [interactionMode, setInteractionMode] = useState<'draw' | 'pick'>('draw')
  const activeScreenIndex = Math.min(screenIndex, project.screens.length - 1)
  const activeScreen = project.screens[activeScreenIndex]
  const viewport = clampScreenViewport(
    {
      column: viewportColumn,
      row: viewportRow,
      columns: viewportColumns,
      rows: viewportRows,
    },
    project.target.columns,
    project.target.rows,
  )
  const nativeWidth = viewport.columns * hardware.character.width
  const nativeHeight = viewport.rows * project.target.characterHeight

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null || activeScreen === undefined) {
      return
    }
    const context = canvas.getContext('2d', { alpha: false })
    if (context === null) {
      return
    }
    const draw = () => {
      drawScreenViewport(context, project, activeScreenIndex, viewport)
    }
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
  }, [
    activeScreen,
    activeScreenIndex,
    project,
    viewport.column,
    viewport.columns,
    viewport.row,
    viewport.rows,
  ])

  const handleCell = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const bounds = canvas.getBoundingClientRect()
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width)
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height)
    const cell = screenCellAtCanvasPoint(
      x,
      y,
      viewport,
      hardware.character.width,
      project.target.characterHeight,
      project.target.columns,
    )
    if (cell === undefined || activeScreen === undefined) {
      return
    }
    if (interactionMode === 'pick') {
      const colourCell = decodeColourCell(
        hardware,
        activeScreen.colourRam[cell.index] ?? 0,
      )
      tools.setCharacterIndex(activeScreen.characterRam[cell.index] ?? 0)
      tools.setCharacterColour(colourCell.characterColour)
      tools.setMulticolour(colourCell.multicolour)
      return
    }
    session.execute(`Paint ${activeScreen.name} cell`, {
      type: 'screen/set-cell',
      screenId: activeScreen.id,
      cellIndex: cell.index,
      character: tools.characterIndex,
      characterColour: tools.characterColour,
      multicolour: tools.multicolour,
    })
  }

  if (activeScreen === undefined) {
    return <p>No screen is available.</p>
  }

  return (
    <section className="workspace-panel screen-panel" data-panel-instance={instanceId}>
      <header className="panel-heading compact">
        <div>
          <p className="eyebrow">Viewport-based Canvas 2D</p>
          <h2>Screen editor</h2>
        </div>
        <span className="revision">{activeScreen.name}</span>
      </header>

      <div className="screen-command-bar">
        <label>
          <span>Screen</span>
          <select
            value={activeScreenIndex}
            onChange={(event) => setScreenIndex(Number(event.currentTarget.value))}
          >
            {project.screens.map((screen, index) => (
              <option key={screen.id} value={index}>{screen.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Zoom {zoom}×</span>
          <input
            type="range"
            min="1"
            max="5"
            value={zoom}
            onChange={(event) => setZoom(Number(event.currentTarget.value))}
          />
        </label>
        <label className="checkbox-control">
          <input
            type="checkbox"
            checked={showGrid}
            onChange={(event) => setShowGrid(event.currentTarget.checked)}
          />
          <span>Grid</span>
        </label>
      </div>

      <div className="active-cell-tools">
        <div className="mode-buttons" aria-label="Screen interaction mode">
          <button
            type="button"
            className={interactionMode === 'draw' ? 'selected' : undefined}
            aria-pressed={interactionMode === 'draw'}
            onClick={() => setInteractionMode('draw')}
          >
            Draw
          </button>
          <button
            type="button"
            className={interactionMode === 'pick' ? 'selected' : undefined}
            aria-pressed={interactionMode === 'pick'}
            onClick={() => setInteractionMode('pick')}
          >
            Pick
          </button>
        </div>
        <div className="active-character" title="Selected in the Character Editor tool window">
          <span>Paint character</span>
          <strong>{tools.characterIndex}</strong>
        </div>
        <div className="mode-buttons" aria-label="Cell display mode">
          <button
            type="button"
            className={!tools.multicolour ? 'selected' : undefined}
            aria-pressed={!tools.multicolour}
            onClick={() => tools.setMulticolour(false)}
          >
            Hires
          </button>
          <button
            type="button"
            className={tools.multicolour ? 'selected' : undefined}
            aria-pressed={tools.multicolour}
            onClick={() => tools.setMulticolour(true)}
          >
            MC
          </button>
        </div>
        <div className="cell-colour-swatches" aria-label="Cell CHAR colour">
          {Array.from(
            { length: hardware.character.foregroundRange.maximum + 1 },
            (_, colour) => (
              <button
                type="button"
                key={colour}
                className={tools.characterColour === colour ? 'selected' : undefined}
                aria-label={`CHAR colour ${colour}`}
                aria-pressed={tools.characterColour === colour}
                title={`CHAR colour ${colour}`}
                style={{
                  backgroundColor: hardware.palette[project.target.videoStandard][colour],
                }}
                onClick={() => tools.setCharacterColour(colour)}
              />
            ),
          )}
        </div>
      </div>

      <VicRegisterControls />

      <div className="screen-canvas-frame">
        <div
          className="screen-canvas-layer"
          style={{
            '--screen-width': `${nativeWidth * zoom}px`,
            '--screen-height': `${nativeHeight * zoom}px`,
            '--cell-width': `${hardware.character.width * zoom}px`,
            '--cell-height': `${project.target.characterHeight * zoom}px`,
          } as CSSProperties}
        >
          <canvas
            ref={canvasRef}
            width={nativeWidth}
            height={nativeHeight}
            aria-label={`${activeScreen.name}, viewport column ${viewport.column}, row ${viewport.row}`}
            data-interaction-mode={interactionMode}
            onPointerDown={handleCell}
          />
          {showGrid ? <div className="screen-grid-overlay" aria-hidden="true" /> : null}
        </div>
      </div>
      <p className="panel-hint">
        Draw sets the character, CHAR colour, and MC designation as one undoable
        hardware transaction. Pick reads those attributes from an existing cell
        into the shared Character Editor tools.
      </p>

      <details className="viewport-disclosure">
        <summary>
          Viewport: column {viewport.column}, row {viewport.row}, {viewport.columns} ×{' '}
          {viewport.rows} cells
        </summary>
        <fieldset className="viewport-controls">
          <legend>Large logical screen viewport</legend>
          <label>
            <span>Column</span>
            <input
              type="number"
              min="0"
              max={project.target.columns - 1}
              value={viewport.column}
              onChange={(event) => setViewportColumn(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            <span>Row</span>
            <input
              type="number"
              min="0"
              max={project.target.rows - 1}
              value={viewport.row}
              onChange={(event) => setViewportRow(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            <span>Columns shown</span>
            <input
              type="number"
              min="1"
              max={Math.min(project.target.columns, MAX_SCREEN_VIEWPORT_COLUMNS)}
              value={viewport.columns}
              onChange={(event) => setViewportColumns(Number(event.currentTarget.value))}
            />
          </label>
          <label>
            <span>Rows shown</span>
            <input
              type="number"
              min="1"
              max={Math.min(project.target.rows, MAX_SCREEN_VIEWPORT_ROWS)}
              value={viewport.rows}
              onChange={(event) => setViewportRows(Number(event.currentTarget.value))}
            />
          </label>
        </fieldset>
      </details>
      <HistoryControls />
    </section>
  )
}
