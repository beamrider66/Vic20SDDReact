import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { decodeColourCell, pixelSourceValue } from '../../domain/colour'
import type { PixelColourSource } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import { drawScreenViewport } from '../../rendering'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import {
  createBitmapWriteCommands,
  createBitmapFillBuffer,
  bitmapCoordinatesUseMulticolourPixels,
  bitmapSelectionIsMulticolour,
  bitmapSurfaceSize,
  bitmapRectContainsPoint,
  createBitmapDropCommands,
  dragBitmapRectToPoint,
  cropBitmapBuffer,
  normalizeBitmapRect,
  readBitmapBuffer,
  transformBitmapBuffer,
  type BitmapBuffer,
  type BitmapPoint,
  type BitmapRect,
  type BitmapOperation,
} from '../bitmap/bitmapOperations'
import { parseBitmapEditorConfig } from '../bitmap/bitmapSelection'
import { BitmapImportDialog } from '../bitmap/BitmapImportDialog'
import { PixelSourcePicker } from '../character/PixelSourcePicker'

interface BitmapPaintStroke {
  readonly pointerId: number
  readonly source: PixelColourSource
  readonly rows: Map<number, number[]>
  lastPoint?: BitmapPoint
}

interface BitmapNewSelectionDrag {
  readonly pointerId: number
  readonly kind: 'new'
  readonly anchor: BitmapPoint
}

interface BitmapMoveSelectionDrag {
  readonly pointerId: number
  readonly kind: 'move'
  readonly source: BitmapRect
  readonly grabbed: BitmapPoint
  destination: BitmapRect
  copy: boolean
  moved: boolean
}

type BitmapSelectionDrag = BitmapNewSelectionDrag | BitmapMoveSelectionDrag

type BitmapEditorAction = BitmapOperation | 'select-all' | 'copy' | 'paste' | 'revert' | 'fill'

function pointsBetween(from: BitmapPoint, to: BitmapPoint): readonly BitmapPoint[] {
  const points: BitmapPoint[] = []
  let x = from.x
  let y = from.y
  const dx = Math.abs(to.x - x)
  const dy = Math.abs(to.y - y)
  const stepX = x < to.x ? 1 : -1
  const stepY = y < to.y ? 1 : -1
  let error = dx - dy
  while (true) {
    points.push({ x, y })
    if (x === to.x && y === to.y) {
      return points
    }
    const doubled = error * 2
    if (doubled > -dy) {
      error -= dy
      x += stepX
    }
    if (doubled < dx) {
      error += dx
      y += stepY
    }
  }
}

function squareFocus(
  anchor: BitmapPoint,
  focus: BitmapPoint,
  width: number,
  height: number,
): BitmapPoint {
  const directionX = focus.x < anchor.x ? -1 : 1
  const directionY = focus.y < anchor.y ? -1 : 1
  const availableX = directionX < 0 ? anchor.x : width - 1 - anchor.x
  const availableY = directionY < 0 ? anchor.y : height - 1 - anchor.y
  const distance = Math.min(
    Math.max(Math.abs(focus.x - anchor.x), Math.abs(focus.y - anchor.y)),
    availableX,
    availableY,
  )
  return {
    x: anchor.x + distance * directionX,
    y: anchor.y + distance * directionY,
  }
}

const BITMAP_OPERATION_LABELS: Readonly<Record<BitmapOperation, string>> = {
  clear: 'Clear',
  invert: 'Invert',
  'flip-horizontal': 'Flip bitmap horizontally',
  'flip-horizontal-multicolour': 'Flip bitmap MC pixels horizontally',
  'flip-vertical': 'Flip bitmap vertically',
  'shift-up': 'Shift bitmap up',
  'shift-down': 'Shift bitmap down',
  'shift-left': 'Shift bitmap left',
  'shift-right': 'Shift bitmap right',
  'rotate-clockwise': 'Rotate bitmap clockwise',
  'rotate-counterclockwise': 'Rotate bitmap counterclockwise',
}

export function BitmapPanel({ config }: { readonly config: unknown }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const paintStrokeRef = useRef<BitmapPaintStroke | undefined>(undefined)
  const selectionDragRef = useRef<BitmapSelectionDrag | undefined>(undefined)
  const selectionRef = useRef<BitmapRect | undefined>(undefined)
  const session = useProjectSession()
  const { documentEpoch, project } = useProjectSessionSnapshot()
  const parsed = useMemo(() => parseBitmapEditorConfig(config), [config])
  const hardware = getHardwareProfile(project.target.hardware)
  const screenIndex = parsed === undefined
    ? -1
    : project.screens.findIndex((candidate) => candidate.id === parsed.screenId)
  const screen = project.screens[screenIndex]
  const valid = parsed !== undefined &&
    screen !== undefined &&
    parsed.lastRow < project.target.rows &&
    parsed.lastColumn < project.target.columns
  const viewport = useMemo(() => valid && parsed !== undefined
    ? {
        column: parsed.firstColumn,
        row: parsed.firstRow,
        columns: parsed.lastColumn - parsed.firstColumn + 1,
        rows: parsed.lastRow - parsed.firstRow + 1,
      }
    : undefined, [parsed, valid])
  const [source, setSource] = useState<PixelColourSource>('character')
  const [interactionMode, setInteractionMode] = useState<'select' | 'draw'>('select')
  const [selection, setSelection] = useState<BitmapRect>()
  const [selectionAnchor, setSelectionAnchor] = useState<BitmapPoint>()
  const [selectionDragPreview, setSelectionDragPreview] = useState<{
    readonly destination: BitmapRect
    readonly copy: boolean
  }>()
  const [showImageImport, setShowImageImport] = useState(false)
  const [clipboard, setClipboard] = useState<BitmapBuffer>()
  const [openState, setOpenState] = useState<BitmapBuffer>()
  const [showCharacterGrid, setShowCharacterGrid] = useState(true)
  const [showPixelGrid, setShowPixelGrid] = useState(true)
  const [previewRows, setPreviewRows] = useState<ReadonlyMap<number, readonly number[]>>(
    () => new Map(),
  )
  const canvasWidth = (viewport?.columns ?? 1) * hardware.character.width
  const nativeHeight = (viewport?.rows ?? 1) * project.target.characterHeight
  const logicalWidth = valid && screen !== undefined && parsed !== undefined
    ? bitmapSurfaceSize(project, screen, parsed).width
    : canvasWidth
  const multicolourCoordinates = valid && screen !== undefined && parsed !== undefined
    ? bitmapCoordinatesUseMulticolourPixels(project, screen, parsed)
    : false
  const fullSelection = useMemo<BitmapRect>(() => ({
    x: 0,
    y: 0,
    width: logicalWidth,
    height: nativeHeight,
  }), [logicalWidth, nativeHeight])
  const bitmapIsMulticolour = valid && screen !== undefined && parsed !== undefined
    ? bitmapSelectionIsMulticolour(project, screen, parsed, selection)
    : false
  const updateSelection = (nextSelection: BitmapRect | undefined) => {
    selectionRef.current = nextSelection
    setSelection(nextSelection)
  }

  useEffect(() => {
    paintStrokeRef.current = undefined
    selectionDragRef.current = undefined
    setPreviewRows(new Map())
    updateSelection(undefined)
    setSelectionAnchor(undefined)
    setSelectionDragPreview(undefined)
    setClipboard(undefined)
    setInteractionMode('select')
    if (parsed !== undefined && screen !== undefined && valid) {
      setOpenState(readBitmapBuffer(project, screen, parsed, fullSelection))
    } else {
      setOpenState(undefined)
    }
  }, [
    documentEpoch,
    parsed?.screenId,
    parsed?.firstRow,
    parsed?.lastRow,
    parsed?.firstColumn,
    parsed?.lastColumn,
    project.target.characterHeight,
    multicolourCoordinates,
  ])

  useEffect(() => {
    if (!bitmapIsMulticolour && source !== 'background' && source !== 'character') {
      setSource('character')
    }
  }, [bitmapIsMulticolour, source])

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null || viewport === undefined || screen === undefined) {
      return
    }
    const context = canvas.getContext('2d', { alpha: false })
    if (context === null) {
      return
    }
    const draw = () => drawScreenViewport(
      context,
      project,
      screenIndex,
      viewport,
      'normal',
      undefined,
      previewRows,
    )
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
  }, [previewRows, project, screen, screenIndex, viewport])

  if (parsed === undefined) {
    return <section className="bitmap-panel empty-panel">Invalid bitmap selection.</section>
  }
  if (!valid || screen === undefined || viewport === undefined) {
    return (
      <section className="bitmap-panel empty-panel">
        This screen selection is no longer available. Close this tab and open it
        again from the Screen editor.
      </section>
    )
  }

  const pointAtPointer = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): BitmapPoint | undefined => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = Math.floor(
      (event.clientX - bounds.left) * (logicalWidth / bounds.width),
    )
    const y = Math.floor(
      (event.clientY - bounds.top) * (event.currentTarget.height / bounds.height),
    )
    return x >= 0 && y >= 0 && x < logicalWidth && y < nativeHeight
      ? { x, y }
      : undefined
  }

  const paintPoint = (stroke: BitmapPaintStroke, point: BitmapPoint) => {
    const pixelColumnsPerCell = multicolourCoordinates
      ? hardware.character.width / 2
      : hardware.character.width
    const cellColumn = Math.floor(point.x / pixelColumnsPerCell)
    const cellRow = Math.floor(point.y / project.target.characterHeight)
    const screenColumn = parsed.firstColumn + cellColumn
    const screenRow = parsed.firstRow + cellRow
    const cellIndex = screenRow * project.target.columns + screenColumn
    const characterIndex = screen.characterRam[cellIndex] ?? 0
    const character = project.characters[characterIndex]
    if (character === undefined) {
      return
    }
    const rows = stroke.rows.get(characterIndex) ?? [...character.rows]
    if (!stroke.rows.has(characterIndex)) {
      stroke.rows.set(characterIndex, rows)
    }
    const characterRow = point.y % project.target.characterHeight
    const localPixelColumn = point.x % pixelColumnsPerCell
    const current = rows[characterRow] ?? 0
    const multicolour = decodeColourCell(
      hardware,
      screen.colourRam[cellIndex] ?? 0,
    ).multicolour
    const selector = pixelSourceValue(hardware, stroke.source)
    if (multicolour) {
      const pixelColumn = multicolourCoordinates
        ? localPixelColumn
        : Math.floor(localPixelColumn / 2)
      const shift = hardware.character.width - 2 - pixelColumn * 2
      rows[characterRow] = (current & ~(0b11 << shift)) | (selector << shift)
    } else {
      const mask = 1 << (hardware.character.width - 1 - localPixelColumn)
      rows[characterRow] = selector >= 2 ? current | mask : current & ~mask
    }
  }

  const extendPaintStroke = (point: BitmapPoint) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined) {
      return
    }
    for (const next of pointsBetween(stroke.lastPoint ?? point, point)) {
      paintPoint(stroke, next)
    }
    stroke.lastPoint = point
    setPreviewRows(new Map(stroke.rows))
  }

  const finishPaintStroke = (pointerId: number) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined || stroke.pointerId !== pointerId) {
      return
    }
    paintStrokeRef.current = undefined
    setPreviewRows(new Map())
    const commands = [...stroke.rows.entries()]
      .filter(([characterIndex, rows]) => rows.some(
        (row, index) => row !== project.characters[characterIndex]?.rows[index],
      ))
      .map(([characterIndex, rows]) => ({
        type: 'character/replace-bitmap' as const,
        characterIndex,
        rows,
      }))
    if (commands.length > 0) {
      session.execute(
        `Paint bitmap selection (${commands.length} character${commands.length === 1 ? '' : 's'})`,
        { type: 'project/batch', commands },
      )
    }
  }

  const applyBuffer = (
    label: string,
    origin: BitmapPoint,
    buffer: BitmapBuffer,
  ) => {
    const commands = createBitmapWriteCommands(
      project,
      screen,
      parsed,
      origin,
      buffer,
    )
    if (commands.length > 0) {
      session.execute(label, { type: 'project/batch', commands })
    }
  }

  const handleOperation = (action: BitmapEditorAction) => {
    if (action === 'select-all') {
      setInteractionMode('select')
      updateSelection(fullSelection)
      setSelectionAnchor({ x: 0, y: 0 })
      return
    }
    const currentSelection = selectionRef.current
    if (currentSelection === undefined) {
      return
    }
    if (action === 'copy') {
      setClipboard(readBitmapBuffer(project, screen, parsed, currentSelection))
      return
    }
    if (action === 'paste') {
      if (clipboard !== undefined) {
        applyBuffer('Paste bitmap selection', currentSelection, clipboard)
      }
      return
    }
    if (action === 'revert') {
      if (openState !== undefined) {
        applyBuffer(
          'Revert bitmap selection to open state',
          currentSelection,
          cropBitmapBuffer(openState, currentSelection),
        )
      }
      return
    }
    if (action === 'fill') {
      applyBuffer(
        `Fill ${currentSelection.width} × ${currentSelection.height} bitmap pixels with ${source}`,
        currentSelection,
        createBitmapFillBuffer(project, screen, parsed, currentSelection, source),
      )
      return
    }
    const sourceBuffer = readBitmapBuffer(project, screen, parsed, currentSelection)
    applyBuffer(
      `${BITMAP_OPERATION_LABELS[action]} ${currentSelection.width} × ${currentSelection.height} pixels`,
      currentSelection,
      transformBitmapBuffer(sourceBuffer, action, multicolourCoordinates),
    )
  }

  const handleClipboardShortcut = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    if (event.key === 'Delete' && selectionRef.current !== undefined) {
      event.preventDefault()
      handleOperation('clear')
      return
    }
    if (!event.ctrlKey && !event.metaKey) {
      return
    }
    const key = event.key.toLowerCase()
    if (key === 'a') {
      event.preventDefault()
      handleOperation('select-all')
    } else if (key === 'c' && selectionRef.current !== undefined) {
      event.preventDefault()
      handleOperation('copy')
    } else if (key === 'v' && selectionRef.current !== undefined && clipboard !== undefined) {
      event.preventDefault()
      handleOperation('paste')
    }
  }

  const selectionStyle = selection === undefined ? undefined : {
    left: `${(selection.x / logicalWidth) * 100}%`,
    top: `${(selection.y / nativeHeight) * 100}%`,
    width: `${(selection.width / logicalWidth) * 100}%`,
    height: `${(selection.height / nativeHeight) * 100}%`,
  }
  const selectionAnchorStyle = selection === undefined || selectionAnchor === undefined
    ? undefined
    : {
        left: `${(selectionAnchor.x / logicalWidth) * 100}%`,
        top: `${(selectionAnchor.y / nativeHeight) * 100}%`,
        width: `${100 / logicalWidth}%`,
        height: `${100 / nativeHeight}%`,
      }
  const selectionDragStyle = selectionDragPreview === undefined ? undefined : {
    left: `${(selectionDragPreview.destination.x / logicalWidth) * 100}%`,
    top: `${(selectionDragPreview.destination.y / nativeHeight) * 100}%`,
    width: `${(selectionDragPreview.destination.width / logicalWidth) * 100}%`,
    height: `${(selectionDragPreview.destination.height / nativeHeight) * 100}%`,
  }
  const canRotate = selection !== undefined && selection.width === selection.height
  const canFlipMulticolour = selection !== undefined && bitmapIsMulticolour &&
    (multicolourCoordinates || (
      selection.x % 2 === 0 && selection.width % 2 === 0
    ))

  return (
    <section className="bitmap-panel">
      <div className="bitmap-toolbar">
        <span>{viewport.columns}×{viewport.rows} characters</span>
        <div className="mode-buttons" aria-label="Bitmap interaction mode">
          <button
            type="button"
            className={interactionMode === 'select' ? 'selected' : undefined}
            aria-pressed={interactionMode === 'select'}
            title="Select a rectangular pixel range for operations and transforms"
            onClick={() => setInteractionMode('select')}
          >
            Select
          </button>
          <button
            type="button"
            className={interactionMode === 'draw' ? 'selected' : undefined}
            aria-pressed={interactionMode === 'draw'}
            title="Paint pixels with the selected VIC colour source; right-drag paints BG"
            onClick={() => {
              setInteractionMode('draw')
              updateSelection(undefined)
              setSelectionAnchor(undefined)
            }}
          >
            Draw
          </button>
        </div>
        <output className="bitmap-selection-size">
          {selection === undefined
            ? 'No pixel selection'
            : `X ${selection.x}–${selection.x + selection.width - 1} · Y ${selection.y}–${selection.y + selection.height - 1} · ${selection.width}×${selection.height}`}
        </output>
        <div className="bitmap-grid-toggles">
          <label title="Show or hide the stronger lines between screen characters">
            <input
              type="checkbox"
              checked={showCharacterGrid}
              onChange={(event) => setShowCharacterGrid(event.currentTarget.checked)}
            />
            Character boundaries
          </label>
          <label title="Show or hide individual pixel boundaries">
            <input
              type="checkbox"
              checked={showPixelGrid}
              onChange={(event) => setShowPixelGrid(event.currentTarget.checked)}
            />
            Pixel grid
          </label>
        </div>
      </div>
      <div className="bitmap-editor-body">
        <aside className="bitmap-tool-column">
          <PixelSourcePicker
            mode={bitmapIsMulticolour ? 'multicolour' : 'hires'}
            selected={source}
            characterColour={undefined}
            characterColourTitle="CHAR colour comes from each observed screen cell"
            onChange={setSource}
          />
          <fieldset
            className="bitmap-pixel-operations"
            aria-label="Pixel selection operations"
          >
            <legend>Pixels</legend>
            <div className="bitmap-pixel-operation-buttons">
              <button type="button" title="Select every pixel in this bitmap" onClick={() => handleOperation('select-all')}>Select All</button>
              <button type="button" disabled={selection === undefined} title="Fill the selected pixels with the selected VIC colour source" onClick={() => handleOperation('fill')}>Fill</button>
              <button type="button" disabled={selection === undefined} title="Import an image into the selected pixels" onClick={() => setShowImageImport(true)}>Import image...</button>
              <button type="button" disabled={selection === undefined} title="Clear the selected pixels to BG" onClick={() => handleOperation('clear')}>Clear</button>
              <button type="button" disabled={selection === undefined} title="Copy the selected pixels" onClick={() => handleOperation('copy')}>Copy</button>
              <button type="button" disabled={selection === undefined || clipboard === undefined} title={clipboard === undefined ? 'Copy a pixel selection first' : 'Paste copied pixels at the selection anchor'} onClick={() => handleOperation('paste')}>Paste</button>
              <button type="button" disabled={selection === undefined || openState === undefined} title="Restore selected pixels to their state when this bitmap editor opened" onClick={() => handleOperation('revert')}>Revert</button>
              <button type="button" disabled={selection === undefined} title="Invert every bit in the selected pixels" onClick={() => handleOperation('invert')}>Invert</button>
            </div>
          </fieldset>
          <fieldset
            className="bitmap-transform-operations"
            aria-label="Bitmap transforms"
          >
            <legend>Transforms</legend>
            <span>Flip</span>
            <div className="bitmap-transform-buttons two-column">
              <button type="button" disabled={selection === undefined} title="Mirror selected pixels from left to right" onClick={() => handleOperation('flip-horizontal')}>Horz</button>
              <button type="button" disabled={selection === undefined} title="Mirror selected pixels from top to bottom" onClick={() => handleOperation('flip-vertical')}>Vert</button>
              <button
                type="button"
                className="wide"
                disabled={selection === undefined || !canFlipMulticolour}
                title={canFlipMulticolour ? 'Reverse two-bit MC pixels' : 'MC flip requires an even, pair-aligned width'}
                onClick={() => handleOperation('flip-horizontal-multicolour')}
              >
                MC Horz
              </button>
            </div>
            <span>Shift (wrap)</span>
            <div className="bitmap-transform-buttons two-column">
              <button type="button" disabled={selection === undefined} title="Shift selected pixels up with wraparound" onClick={() => handleOperation('shift-up')}>Up</button>
              <button type="button" disabled={selection === undefined} title="Shift selected pixels down with wraparound" onClick={() => handleOperation('shift-down')}>Down</button>
              <button type="button" disabled={selection === undefined} title="Shift selected pixels left with wraparound" onClick={() => handleOperation('shift-left')}>Left</button>
              <button type="button" disabled={selection === undefined} title="Shift selected pixels right with wraparound" onClick={() => handleOperation('shift-right')}>Right</button>
            </div>
            <span>Rotate</span>
            <div className="bitmap-transform-buttons two-column">
              <button
                type="button"
                disabled={selection === undefined || !canRotate}
                title={canRotate ? 'Rotate clockwise' : 'Rotation requires a square selection'}
                onClick={() => handleOperation('rotate-clockwise')}
              >
                +90
              </button>
              <button
                type="button"
                disabled={selection === undefined || !canRotate}
                title={canRotate ? 'Rotate counterclockwise' : 'Rotation requires a square selection'}
                onClick={() => handleOperation('rotate-counterclockwise')}
              >
                −90
              </button>
            </div>
          </fieldset>
        </aside>
        <div className="bitmap-canvas-frame">
          <div
            className="bitmap-canvas-layer"
            style={{
              '--bitmap-aspect-ratio': `${canvasWidth} / ${nativeHeight}`,
              '--bitmap-cell-width': `${100 / viewport.columns}%`,
              '--bitmap-cell-height': `${100 / viewport.rows}%`,
            } as CSSProperties}
          >
            <canvas
              ref={canvasRef}
              tabIndex={0}
              width={canvasWidth}
              height={nativeHeight}
              data-interaction-mode={interactionMode}
              aria-label={`Bitmap selection from ${screen.name}: row ${parsed.firstRow} to ${parsed.lastRow}, column ${parsed.firstColumn} to ${parsed.lastColumn}`}
              title={interactionMode === 'draw'
                ? 'Draw with the selected VIC source; right-drag paints BG'
                : 'Drag to select pixels; hold Ctrl/Cmd to constrain the selection to a square'}
              onKeyDown={handleClipboardShortcut}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={(event) => {
                const point = pointAtPointer(event)
                if (point === undefined) {
                  return
                }
                if (interactionMode === 'select') {
                  if (event.button !== 0) {
                    return
                  }
                  event.preventDefault()
                  event.currentTarget.setPointerCapture(event.pointerId)
                  const currentSelection = selectionRef.current
                  if (
                    currentSelection !== undefined &&
                    bitmapRectContainsPoint(currentSelection, point)
                  ) {
                    selectionDragRef.current = {
                      pointerId: event.pointerId,
                      kind: 'move',
                      source: currentSelection,
                      grabbed: point,
                      destination: currentSelection,
                      copy: event.ctrlKey || event.metaKey,
                      moved: false,
                    }
                  } else {
                    selectionDragRef.current = {
                      pointerId: event.pointerId,
                      kind: 'new',
                      anchor: point,
                    }
                    setSelectionAnchor(point)
                    updateSelection(normalizeBitmapRect(point, point))
                  }
                  return
                }
                if (event.button !== 0 && event.button !== 2) {
                  return
                }
                event.preventDefault()
                event.currentTarget.setPointerCapture(event.pointerId)
                paintStrokeRef.current = {
                  pointerId: event.pointerId,
                  source: event.button === 2 ? 'background' : source,
                  rows: new Map(),
                }
                extendPaintStroke(point)
              }}
              onPointerMove={(event) => {
                const selectionDrag = selectionDragRef.current
                if (selectionDrag?.pointerId === event.pointerId) {
                  const point = pointAtPointer(event)
                  if (point !== undefined) {
                    if (selectionDrag.kind === 'move') {
                      selectionDrag.moved = selectionDrag.moved ||
                        point.x !== selectionDrag.grabbed.x ||
                        point.y !== selectionDrag.grabbed.y
                      selectionDrag.destination = dragBitmapRectToPoint(
                        selectionDrag.source,
                        selectionDrag.grabbed,
                        point,
                        logicalWidth,
                        nativeHeight,
                      )
                      selectionDrag.copy = event.ctrlKey || event.metaKey
                      setSelectionDragPreview({
                        destination: selectionDrag.destination,
                        copy: selectionDrag.copy,
                      })
                    } else {
                      updateSelection(normalizeBitmapRect(
                        selectionDrag.anchor,
                        event.ctrlKey || event.metaKey
                          ? squareFocus(
                              selectionDrag.anchor,
                              point,
                              logicalWidth,
                              nativeHeight,
                            )
                          : point,
                      ))
                    }
                  }
                  return
                }
                if (paintStrokeRef.current?.pointerId !== event.pointerId) {
                  return
                }
                const point = pointAtPointer(event)
                if (point !== undefined) {
                  extendPaintStroke(point)
                }
              }}
              onPointerUp={(event) => {
                const selectionDrag = selectionDragRef.current
                if (selectionDrag?.pointerId === event.pointerId) {
                  if (selectionDrag.kind === 'move') {
                    if (selectionDrag.moved) {
                      const commands = createBitmapDropCommands(
                        project,
                        screen,
                        parsed,
                        selectionDrag.source,
                        selectionDrag.destination,
                        event.ctrlKey || event.metaKey,
                      )
                      if (commands.length > 0) {
                        session.execute(
                          `${event.ctrlKey || event.metaKey ? 'Copy' : 'Move'} bitmap selection`,
                          { type: 'project/batch', commands },
                        )
                      }
                      updateSelection(selectionDrag.destination)
                      setSelectionAnchor({
                        x: selectionDrag.destination.x,
                        y: selectionDrag.destination.y,
                      })
                    } else {
                      updateSelection(normalizeBitmapRect(
                        selectionDrag.grabbed,
                        selectionDrag.grabbed,
                      ))
                      setSelectionAnchor(selectionDrag.grabbed)
                    }
                  }
                  selectionDragRef.current = undefined
                  setSelectionDragPreview(undefined)
                } else {
                  finishPaintStroke(event.pointerId)
                }
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  event.currentTarget.releasePointerCapture(event.pointerId)
                }
              }}
              onPointerCancel={(event) => {
                if (selectionDragRef.current?.pointerId === event.pointerId) {
                  selectionDragRef.current = undefined
                  setSelectionDragPreview(undefined)
                }
                finishPaintStroke(event.pointerId)
              }}
              onLostPointerCapture={(event) => {
                if (selectionDragRef.current?.pointerId === event.pointerId) {
                  selectionDragRef.current = undefined
                  setSelectionDragPreview(undefined)
                }
                finishPaintStroke(event.pointerId)
              }}
            />
            {showPixelGrid ? (
              <div className="bitmap-pixel-grid" aria-hidden="true">
                {Array.from({ length: viewport.rows }, (_, cellRow) =>
                  Array.from({ length: viewport.columns }, (_, cellColumn) => {
                    const screenCellIndex =
                      (parsed.firstRow + cellRow) * project.target.columns +
                      parsed.firstColumn + cellColumn
                    const multicolour = decodeColourCell(
                      hardware,
                      screen.colourRam[screenCellIndex] ?? 0,
                    ).multicolour
                    return (
                      <div
                        key={`${cellRow}-${cellColumn}`}
                        className="bitmap-pixel-grid-cell"
                        style={{
                          left: `${(cellColumn / viewport.columns) * 100}%`,
                          top: `${(cellRow / viewport.rows) * 100}%`,
                          width: `${100 / viewport.columns}%`,
                          height: `${100 / viewport.rows}%`,
                          '--bitmap-pixel-width': multicolour ? '25%' : '12.5%',
                        } as CSSProperties}
                      />
                    )
                  }),
                )}
              </div>
            ) : null}
            {showCharacterGrid ? <div className="bitmap-character-grid" aria-hidden="true" /> : null}
            {selectionStyle === undefined ? null : (
              <div
                className="bitmap-selection-overlay"
                style={selectionStyle}
                aria-hidden="true"
              />
            )}
            {selectionAnchorStyle === undefined ? null : (
              <div
                className="bitmap-selection-focus-pixel"
                style={selectionAnchorStyle}
                aria-hidden="true"
              />
            )}
            {selectionDragStyle === undefined ? null : (
              <div
                className={`bitmap-selection-drop-preview ${
                  selectionDragPreview?.copy ? 'copy' : 'move'
                }`}
                style={selectionDragStyle}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
      <p className="panel-hint">
        Select a pixel rectangle for the left-hand tools; hold Ctrl/Cmd while selecting
        to constrain it to a square. Draw uses the local VIC source chooser and
        right-drag paints BG. Each tile follows its screen cell's CHAR colour and
        MC state. Every mutation is one global undo step; reused character numbers
        remain linked.
      </p>
      {showImageImport && selection !== undefined ? (
        <BitmapImportDialog
          project={project}
          screen={screen}
          config={parsed}
          selection={selection}
          onClose={() => setShowImageImport(false)}
          onImport={(buffer) => {
            applyBuffer('Import image into bitmap selection', selection, buffer)
            setShowImageImport(false)
          }}
        />
      ) : null}
    </section>
  )
}
