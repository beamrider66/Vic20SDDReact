import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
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

export function ScreenPanel({ instanceId }: { readonly instanceId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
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
  const [paintCharacter, setPaintCharacter] = useState(0)
  const [paintColour, setPaintColour] = useState(1)
  const [paintMulticolour, setPaintMulticolour] = useState(false)
  const [zoom, setZoom] = useState(2)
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

  const paintCell = (event: ReactPointerEvent<HTMLCanvasElement>) => {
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
    session.execute(`Paint ${activeScreen.name} cell`, {
      type: 'screen/set-cell',
      screenId: activeScreen.id,
      cellIndex: cell.index,
      character: paintCharacter,
      characterColour: paintColour,
      multicolour: paintMulticolour,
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

      <div className="screen-editor-toolbar">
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
          <span>Character</span>
          <input
            type="number"
            min="0"
            max={hardware.character.count - 1}
            value={paintCharacter}
            onChange={(event) => {
              const value = Number(event.currentTarget.value)
              if (Number.isInteger(value) && value >= 0 && value < hardware.character.count) {
                setPaintCharacter(value)
              }
            }}
          />
        </label>
        <label>
          <span>Cell CHAR colour</span>
          <select
            value={paintColour}
            onChange={(event) => setPaintColour(Number(event.currentTarget.value))}
          >
            {Array.from(
              { length: hardware.character.foregroundRange.maximum + 1 },
              (_, value) => <option key={value}>{value}</option>,
            )}
          </select>
        </label>
        <label className="checkbox-control">
          <input
            type="checkbox"
            checked={paintMulticolour}
            onChange={(event) => setPaintMulticolour(event.currentTarget.checked)}
          />
          <span>MC colour cell</span>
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
      </div>

      <fieldset className="viewport-controls">
        <legend>Local viewport</legend>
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

      <div className="screen-canvas-frame">
        <canvas
          ref={canvasRef}
          width={nativeWidth}
          height={nativeHeight}
          aria-label={`${activeScreen.name}, viewport column ${viewport.column}, row ${viewport.row}`}
          onPointerDown={paintCell}
          style={{
            '--screen-width': `${nativeWidth * zoom}px`,
            '--screen-height': `${nativeHeight * zoom}px`,
          } as CSSProperties}
        />
      </div>
      <p className="panel-hint">
        Clicking a cell sets its character, CHAR colour, and MC designation as
        one undoable hardware transaction. Viewport and zoom stay local to this panel.
      </p>
      <VicRegisterControls />
      <HistoryControls />
    </section>
  )
}
