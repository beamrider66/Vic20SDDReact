import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  MAX_TILE_CHAR_DIMENSION,
  MAX_TILE_MAP_DIMENSION,
  type CharacterMode,
} from '../../domain/types'
import {
  clampTileMapViewport,
  drawTileMapViewport,
  fitTileMapViewport,
  TILE_MAP_CELL_PADDING,
  tilePixelSize,
} from '../../rendering'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { useEditorTools } from '../../state/EditorToolsContext'
import {
  clampTileMapSelection,
  copyTileMapSelection,
  describeTileMapSelection,
  normalizeTileMapSelection,
  tileMapSelectionCellIndices,
  type TileMapClipboard,
  type TileMapSelection,
} from '../tilemap/selection'
import { screenStrokeCellsBetween } from '../screen/stroke'

type TileMapInteractionMode = 'select' | 'paint'

interface TileMapSelectionDrag {
  readonly pointerId: number
  readonly anchor: TileMapSelection
  focus: TileMapSelection
  moved: boolean
}

const TILE_MAP_ZOOM_STEPS = [1, 2, 3, 4, 6, 8]

function stepTileMapZoom(current: number, direction: number): number {
  const index = TILE_MAP_ZOOM_STEPS.indexOf(current)
  if (index < 0) {
    return 1
  }
  const next = index + direction
  return TILE_MAP_ZOOM_STEPS[Math.max(0, Math.min(TILE_MAP_ZOOM_STEPS.length - 1, next))] ?? 1
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min
  }
  return Math.max(min, Math.min(max, Math.round(value)))
}

export function TileMapPanel({ instanceId }: { readonly instanceId: string }) {
  const session = useProjectSession()
  const { documentEpoch, project } = useProjectSessionSnapshot()
  const tools = useEditorTools()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const { tileMap, tileSet } = project
  const tileCount = tileSet.tiles.length
  const focusedTileIndex = Math.min(
    tools.focusedTileIndex,
    Math.max(0, tileCount - 1),
  )

  const [interactionMode, setInteractionMode] =
    useState<TileMapInteractionMode>('paint')
  const [zoom, setZoom] = useState(2)
  const [showTileGrid, setShowTileGrid] = useState(true)
  const [showCharGrid, setShowCharGrid] = useState(false)
  const [characterMode, setCharacterMode] = useState<CharacterMode>('hires')
  const [selection, setSelection] = useState<TileMapSelection>()
  const [selectionDragPreview, setSelectionDragPreview] =
    useState<TileMapSelection>()
  const [clipboard, setClipboard] = useState<TileMapClipboard>()
  const [mapRowsInput, setMapRowsInput] = useState(String(tileMap.rows))
  const [mapColsInput, setMapColsInput] = useState(String(tileMap.cols))
  const [charRowsInput, setCharRowsInput] = useState(String(tileSet.charRows))
  const [charColsInput, setCharColsInput] = useState(String(tileSet.charCols))
  const [viewportColumn, setViewportColumn] = useState(0)
  const [viewportRow, setViewportRow] = useState(0)
  const [viewportColumns, setViewportColumns] = useState(0)
  const [viewportRows, setViewportRows] = useState(0)

  const selectionDragRef = useRef<TileMapSelectionDrag | undefined>(undefined)
  const paintStrokeRef = useRef<{
    readonly pointerId: number
    readonly tileIndex: number
    readonly cells: Map<number, number>
    lastCell: { readonly row: number; readonly column: number }
  } | undefined>(undefined)
  const [paintPreview, setPaintPreview] = useState<Map<number, number>>(new Map())

  // Keep the size inputs in sync when the project changes externally.
  useEffect(() => {
    setMapRowsInput(String(tileMap.rows))
    setMapColsInput(String(tileMap.cols))
  }, [tileMap.rows, tileMap.cols])
  useEffect(() => {
    setCharRowsInput(String(tileSet.charRows))
    setCharColsInput(String(tileSet.charCols))
  }, [tileSet.charRows, tileSet.charCols])

  // Reset transient state when the document changes.
  useEffect(() => {
    setSelection(undefined)
    setSelectionDragPreview(undefined)
    setClipboard(undefined)
    setPaintPreview(new Map())
    selectionDragRef.current = undefined
    paintStrokeRef.current = undefined
  }, [documentEpoch])

  const tileSize = tilePixelSize(project)
  const cellWidth = tileSize.width + TILE_MAP_CELL_PADDING * 2
  const cellHeight = tileSize.height + TILE_MAP_CELL_PADDING * 2

  // When the map geometry changes, reset the viewport to the fitted origin so
  // the visible region stays valid and the pixel budget is respected.
  useEffect(() => {
    setViewportColumn(0)
    setViewportRow(0)
    setViewportColumns(0)
    setViewportRows(0)
  }, [tileMap.rows, tileMap.cols, cellWidth, cellHeight])

  // When the map shrinks, clamp the active selection to the new bounds so
  // Fill/Clear/Paste never submit out-of-range cell commands.
  useEffect(() => {
    setSelection((current) => clampTileMapSelection(current, tileMap.rows, tileMap.cols))
    setSelectionDragPreview((current) => clampTileMapSelection(current, tileMap.rows, tileMap.cols))
  }, [tileMap.rows, tileMap.cols])

  // When tiles are added or removed, the clipboard's tile indices may no
  // longer be valid, so invalidate it to keep Paste from throwing.
  useEffect(() => {
    setClipboard(undefined)
  }, [tileCount])

  // The viewport is bounded so that very large maps never allocate a canvas
  // buffer that would exhaust browser memory. When the map fits within the
  // pixel budget the whole map is shown; otherwise a fitted sub-region is.
  const fittedViewport = useMemo(
    () => fitTileMapViewport(tileMap.cols, tileMap.rows, cellWidth, cellHeight),
    [tileMap.cols, tileMap.rows, cellWidth, cellHeight],
  )
  const viewport = useMemo(
    () =>
      clampTileMapViewport(
        {
          column: viewportColumn,
          row: viewportRow,
          columns: viewportColumns || fittedViewport.columns,
          rows: viewportRows || fittedViewport.rows,
        },
        tileMap.cols,
        tileMap.rows,
        cellWidth,
        cellHeight,
      ),
    [
      viewportColumn,
      viewportRow,
      viewportColumns,
      viewportRows,
      fittedViewport,
      tileMap.cols,
      tileMap.rows,
      cellWidth,
      cellHeight,
    ],
  )
  const viewportIsBounded =
    fittedViewport.columns < tileMap.cols || fittedViewport.rows < tileMap.rows

  const canvasWidth = viewport.columns * cellWidth
  const canvasHeight = viewport.rows * cellHeight

  const selectedCellIndices = useMemo(() => {
    const active = selectionDragPreview ?? selection
    if (active === undefined) {
      return new Set<number>()
    }
    return new Set(tileMapSelectionCellIndices(active, tileMap.cols))
  }, [selection, selectionDragPreview, tileMap.cols])

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null) {
      return
    }
    const context = canvas.getContext('2d', { alpha: false })
    if (context === null) {
      return
    }
    const draw = () => {
      drawTileMapViewport(context, project, viewport, {
        showCharGrid,
        showTileGrid,
        selectedCellIndices,
        focusedTileIndex,
        characterMode,
        previewCells: paintPreview,
      })
    }
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
    // Only the project fields the draw path reads are listed so unrelated
    // project changes (e.g. screen edits) do not force a tile-map redraw.
  }, [
    project.target,
    project.registers,
    project.tileSet,
    project.tileMap,
    project.characters,
    viewport,
    showCharGrid,
    showTileGrid,
    characterMode,
    selectedCellIndices,
    focusedTileIndex,
    paintPreview,
  ])

  const cellAtPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const bounds = canvas.getBoundingClientRect()
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width)
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height)
    const column = viewport.column + Math.floor(x / cellWidth)
    const row = viewport.row + Math.floor(y / cellHeight)
    if (
      row < 0 ||
      column < 0 ||
      row >= tileMap.rows ||
      column >= tileMap.cols ||
      row < viewport.row ||
      row >= viewport.row + viewport.rows ||
      column < viewport.column ||
      column >= viewport.column + viewport.columns
    ) {
      return undefined
    }
    return { row, column, cellIndex: row * tileMap.cols + column }
  }

  // Extend the active paint stroke to a new cell, interpolating the cells
  // between the previous and current pointer positions so fast drags leave no
  // gaps. Cells are collected (not committed) and previewed locally.
  const extendPaintStroke = (cell: {
    readonly row: number
    readonly column: number
    readonly cellIndex: number
  }) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined) {
      return
    }
    const from = stroke.lastCell
    for (const painted of screenStrokeCellsBetween(from, cell, tileMap.cols)) {
      stroke.cells.set(painted.index, stroke.tileIndex)
    }
    stroke.lastCell = { row: cell.row, column: cell.column }
    setPaintPreview(new Map(stroke.cells))
  }

  const commitPaintStroke = (pointerId: number) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined || stroke.pointerId !== pointerId) {
      return
    }
    paintStrokeRef.current = undefined
    setPaintPreview(new Map())
    if (stroke.cells.size === 0) {
      return
    }
    const commands = [...stroke.cells.entries()].map(([cellIndex, tileIndex]) => ({
      type: 'tilemap/set-cell' as const,
      cellIndex,
      tileIndex,
    }))
    session.execute(`Paint ${commands.length} tile map cells`, {
      type: 'project/batch',
      commands,
    })
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = cellAtPointer(event)
    if (cell === undefined) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (interactionMode === 'select') {
      const anchor: TileMapSelection = {
        anchorRow: cell.row,
        anchorColumn: cell.column,
        focusRow: cell.row,
        focusColumn: cell.column,
      }
      selectionDragRef.current = {
        pointerId: event.pointerId,
        anchor,
        focus: anchor,
        moved: false,
      }
      setSelection(anchor)
      setSelectionDragPreview(anchor)
      return
    }
    paintStrokeRef.current = {
      pointerId: event.pointerId,
      tileIndex: focusedTileIndex,
      cells: new Map([[cell.cellIndex, focusedTileIndex]]),
      lastCell: { row: cell.row, column: cell.column },
    }
    setPaintPreview(new Map([[cell.cellIndex, focusedTileIndex]]))
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = cellAtPointer(event)
    if (cell === undefined) {
      return
    }
    const drag = selectionDragRef.current
    if (drag !== undefined && drag.pointerId === event.pointerId) {
      const focus: TileMapSelection = {
        anchorRow: drag.anchor.anchorRow,
        anchorColumn: drag.anchor.anchorColumn,
        focusRow: cell.row,
        focusColumn: cell.column,
      }
      drag.focus = focus
      drag.moved = true
      setSelectionDragPreview(focus)
      return
    }
    if (paintStrokeRef.current?.pointerId === event.pointerId) {
      extendPaintStroke(cell)
    }
  }

  const endPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = selectionDragRef.current
    if (drag !== undefined && drag.pointerId === event.pointerId) {
      setSelection(drag.moved ? drag.focus : drag.anchor)
      setSelectionDragPreview(undefined)
      selectionDragRef.current = undefined
    }
    commitPaintStroke(event.pointerId)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const selectAll = () => {
    setSelection({
      anchorRow: 0,
      anchorColumn: 0,
      focusRow: tileMap.rows - 1,
      focusColumn: tileMap.cols - 1,
    })
  }

  const clearSelection = () => {
    if (selection === undefined) {
      return
    }
    const indices = tileMapSelectionCellIndices(selection, tileMap.cols)
    session.execute(`Clear ${indices.length} tile map cells`, {
      type: 'project/batch',
      commands: indices.map((cellIndex) => ({
        type: 'tilemap/set-cell' as const,
        cellIndex,
        tileIndex: 0,
      })),
    })
  }

  const fillSelection = () => {
    if (selection === undefined) {
      return
    }
    const indices = tileMapSelectionCellIndices(selection, tileMap.cols)
    session.execute(`Fill ${indices.length} tile map cells`, {
      type: 'project/batch',
      commands: indices.map((cellIndex) => ({
        type: 'tilemap/set-cell' as const,
        cellIndex,
        tileIndex: focusedTileIndex,
      })),
    })
  }

  const copySelection = () => {
    if (selection === undefined) {
      return
    }
    setClipboard(copyTileMapSelection(selection, tileMap.cells, tileMap.cols))
  }

  const pasteSelection = () => {
    if (selection === undefined || clipboard === undefined) {
      return
    }
    const bounds = normalizeTileMapSelection(selection)
    const commands = clipboard.cells
      .map((entry) => {
        const row = bounds.firstRow + entry.row
        const column = bounds.firstColumn + entry.column
        if (row >= tileMap.rows || column >= tileMap.cols) {
          return undefined
        }
        return {
          type: 'tilemap/set-cell' as const,
          cellIndex: row * tileMap.cols + column,
          tileIndex: entry.tile,
        }
      })
      .filter((command): command is NonNullable<typeof command> => command !== undefined)
    if (commands.length === 0) {
      return
    }
    session.execute(`Paste ${commands.length} tile map cells`, {
      type: 'project/batch',
      commands,
    })
  }

  const applyMapSize = useCallback(() => {
    const rows = clampInt(Number(mapRowsInput), 1, MAX_TILE_MAP_DIMENSION)
    const cols = clampInt(Number(mapColsInput), 1, MAX_TILE_MAP_DIMENSION)
    setMapRowsInput(String(rows))
    setMapColsInput(String(cols))
    if (rows === tileMap.rows && cols === tileMap.cols) {
      return
    }
    session.execute(`Resize tile map to ${rows}×${cols}`, {
      type: 'tilemap/resize',
      rows,
      cols,
    })
  }, [mapRowsInput, mapColsInput, session, tileMap.rows, tileMap.cols])

  const applyCharSize = useCallback(() => {
    const charRows = clampInt(Number(charRowsInput), 1, MAX_TILE_CHAR_DIMENSION)
    const charCols = clampInt(Number(charColsInput), 1, MAX_TILE_CHAR_DIMENSION)
    setCharRowsInput(String(charRows))
    setCharColsInput(String(charCols))
    if (charRows === tileSet.charRows && charCols === tileSet.charCols) {
      return
    }
    session.execute(`Resize tile characters to ${charRows}×${charCols}`, {
      type: 'tile/geometry',
      charRows,
      charCols,
    })
  }, [charRowsInput, charColsInput, session, tileSet.charRows, tileSet.charCols])

  const selectionLabel = selectionDragPreview !== undefined
    ? describeTileMapSelection(selectionDragPreview)
    : selection === undefined
    ? 'No selection'
    : describeTileMapSelection(selection)

  return (
    <section className="workspace-panel tilemap-panel" data-panel-instance={instanceId}>
      <div className="screen-toolbar">
        <div className="screen-toolbar-row">
          <div className="mode-buttons" aria-label="Tile map interaction mode">
            <button
              type="button"
              className={interactionMode === 'paint' ? 'selected' : undefined}
              aria-pressed={interactionMode === 'paint'}
              title="Paint the focused tile onto the map"
              onClick={() => setInteractionMode('paint')}
            >
              Paint
            </button>
            <button
              type="button"
              className={interactionMode === 'select' ? 'selected' : undefined}
              aria-pressed={interactionMode === 'select'}
              title="Select a rectangular region of the map"
              onClick={() => setInteractionMode('select')}
            >
              Select
            </button>
          </div>
          <div className="zoom-stepper" aria-label="Tile map zoom">
            <span>Zoom</span>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out one step"
              disabled={zoom === TILE_MAP_ZOOM_STEPS[0]}
              onClick={() => setZoom((current) => stepTileMapZoom(current, -1))}
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in one step"
              disabled={zoom === TILE_MAP_ZOOM_STEPS.at(-1)}
              onClick={() => setZoom((current) => stepTileMapZoom(current, 1))}
            >
              +
            </button>
            <output>{zoom}×</output>
          </div>
          {viewportIsBounded && (
            <div className="viewport-controls" aria-label="Tile map viewport">
              <span>View</span>
              <button
                type="button"
                aria-label="Scroll viewport left"
                title="Scroll the viewport left"
                disabled={viewport.column === 0}
                onClick={() => setViewportColumn((current) => Math.max(0, current - 8))}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="Scroll viewport right"
                title="Scroll the viewport right"
                disabled={viewport.column + viewport.columns >= tileMap.cols}
                onClick={() =>
                  setViewportColumn((current) =>
                    Math.min(tileMap.cols - viewport.columns, current + 8),
                  )
                }
              >
                →
              </button>
              <button
                type="button"
                aria-label="Scroll viewport up"
                title="Scroll the viewport up"
                disabled={viewport.row === 0}
                onClick={() => setViewportRow((current) => Math.max(0, current - 8))}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Scroll viewport down"
                title="Scroll the viewport down"
                disabled={viewport.row + viewport.rows >= tileMap.rows}
                onClick={() =>
                  setViewportRow((current) =>
                    Math.min(tileMap.rows - viewport.rows, current + 8),
                  )
                }
              >
                ↓
              </button>
              <output>
                {viewport.column + 1},{viewport.row + 1}
              </output>
            </div>
          )}
          <label className="screen-toggle-control" title="Show or hide the tile grid">
            <input
              type="checkbox"
              aria-label="Show tile grid"
              checked={showTileGrid}
              onChange={(event) => setShowTileGrid(event.currentTarget.checked)}
            />
            <span>Tile grid</span>
          </label>
          <label className="screen-toggle-control" title="Show or hide the character grid">
            <input
              type="checkbox"
              aria-label="Show character grid"
              checked={showCharGrid}
              onChange={(event) => setShowCharGrid(event.currentTarget.checked)}
            />
            <span>Char grid</span>
          </label>
          <label className="screen-toggle-control" title="Preview tile characters in hires or multicolour mode">
            <select
              aria-label="Character preview mode"
              value={characterMode}
              onChange={(event) =>
                setCharacterMode(event.currentTarget.value as CharacterMode)
              }
            >
              <option value="hires">Hires</option>
              <option value="multicolour">Multicolour</option>
            </select>
          </label>
          <output className="selection-range" aria-live="polite">{selectionLabel}</output>
          <button
            className="screen-select-all-button"
            type="button"
            aria-label="Select entire tile map"
            title="Select every cell on the tile map"
            onClick={selectAll}
          >
            Select All
          </button>
        </div>
        <div className="screen-toolbar-row">
          <div className="screen-clipboard-controls" aria-label="Tile map selection actions">
            <button
              type="button"
              disabled={selection === undefined}
              onClick={copySelection}
              title="Copy the selected region to the tile map clipboard"
            >
              Copy
            </button>
            <button
              type="button"
              disabled={selection === undefined || clipboard === undefined}
              onClick={pasteSelection}
              title="Paste the clipboard into the selected region"
            >
              Paste
            </button>
            <button
              type="button"
              disabled={selection === undefined}
              onClick={fillSelection}
              title="Fill the selected region with the focused tile"
            >
              Fill
            </button>
            <button
              type="button"
              disabled={selection === undefined}
              onClick={clearSelection}
              title="Clear the selected region to the first tile"
            >
              Clear
            </button>
          </div>
          <div className="screen-clipboard-controls" aria-label="Tile map size">
            <label className="screen-select-control">
              <span>Map</span>
              <input
                className="tilemap-size-input"
                type="number"
                min={1}
                max={MAX_TILE_MAP_DIMENSION}
                aria-label="Tile map rows"
                value={mapRowsInput}
                onChange={(event) => setMapRowsInput(event.currentTarget.value)}
                onBlur={applyMapSize}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    applyMapSize()
                  }
                }}
              />
              <span>×</span>
              <input
                className="tilemap-size-input"
                type="number"
                min={1}
                max={MAX_TILE_MAP_DIMENSION}
                aria-label="Tile map columns"
                value={mapColsInput}
                onChange={(event) => setMapColsInput(event.currentTarget.value)}
                onBlur={applyMapSize}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    applyMapSize()
                  }
                }}
              />
            </label>
            <label className="screen-select-control">
              <span>Tile</span>
              <input
                className="tilemap-size-input"
                type="number"
                min={1}
                max={MAX_TILE_CHAR_DIMENSION}
                aria-label="Tile character rows"
                value={charRowsInput}
                onChange={(event) => setCharRowsInput(event.currentTarget.value)}
                onBlur={applyCharSize}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    applyCharSize()
                  }
                }}
              />
              <span>×</span>
              <input
                className="tilemap-size-input"
                type="number"
                min={1}
                max={MAX_TILE_CHAR_DIMENSION}
                aria-label="Tile character columns"
                value={charColsInput}
                onChange={(event) => setCharColsInput(event.currentTarget.value)}
                onBlur={applyCharSize}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    applyCharSize()
                  }
                }}
              />
            </label>
          </div>
        </div>
      </div>
      <div className="screen-canvas-frame tilemap-canvas-frame">
        <canvas
          ref={canvasRef}
          className="tilemap-canvas-layer"
          width={canvasWidth}
          height={canvasHeight}
          style={{
            width: canvasWidth * zoom,
            height: canvasHeight * zoom,
            imageRendering: 'pixelated',
          }}
          aria-label={`Tile map, ${tileMap.rows} by ${tileMap.cols}, focused tile ${focusedTileIndex + 1}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onLostPointerCapture={endPointer}
        />
      </div>
      <p className="panel-hint">
        Paint the focused tile onto the map, or switch to Select to copy, paste,
        fill, and clear rectangular regions.
      </p>
    </section>
  )
}
