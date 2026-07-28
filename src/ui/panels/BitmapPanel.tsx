import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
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
  parseBitmapEditorConfig,
} from '../bitmap/bitmapSelection'
import { PixelSourcePicker } from '../character/PixelSourcePicker'

interface BitmapPoint {
  readonly x: number
  readonly y: number
}

interface BitmapStroke {
  readonly pointerId: number
  readonly source: PixelColourSource
  readonly rows: Map<number, number[]>
  lastPoint?: BitmapPoint
}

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

export function BitmapPanel({ config }: { readonly config: unknown }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokeRef = useRef<BitmapStroke | undefined>(undefined)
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
  const [showCharacterGrid, setShowCharacterGrid] = useState(true)
  const [showPixelGrid, setShowPixelGrid] = useState(true)
  const [previewRows, setPreviewRows] = useState<ReadonlyMap<number, readonly number[]>>(
    () => new Map(),
  )
  const nativeWidth = (viewport?.columns ?? 1) * hardware.character.width
  const nativeHeight = (viewport?.rows ?? 1) * project.target.characterHeight

  useEffect(() => {
    strokeRef.current = undefined
    setPreviewRows(new Map())
  }, [documentEpoch, parsed?.screenId])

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
      (event.clientX - bounds.left) * (event.currentTarget.width / bounds.width),
    )
    const y = Math.floor(
      (event.clientY - bounds.top) * (event.currentTarget.height / bounds.height),
    )
    return x >= 0 && y >= 0 && x < nativeWidth && y < nativeHeight
      ? { x, y }
      : undefined
  }

  const paintPoint = (stroke: BitmapStroke, point: BitmapPoint) => {
    const cellColumn = Math.floor(point.x / hardware.character.width)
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
    const physicalColumn = point.x % hardware.character.width
    const current = rows[characterRow] ?? 0
    const multicolour = decodeColourCell(
      hardware,
      screen.colourRam[cellIndex] ?? 0,
    ).multicolour
    const selector = pixelSourceValue(hardware, stroke.source)
    if (multicolour) {
      const pixelColumn = Math.floor(physicalColumn / 2)
      const shift = hardware.character.width - 2 - pixelColumn * 2
      rows[characterRow] = (current & ~(0b11 << shift)) | (selector << shift)
    } else {
      const mask = 1 << (hardware.character.width - 1 - physicalColumn)
      rows[characterRow] = selector >= 2 ? current | mask : current & ~mask
    }
  }

  const extendStroke = (point: BitmapPoint) => {
    const stroke = strokeRef.current
    if (stroke === undefined) {
      return
    }
    for (const next of pointsBetween(stroke.lastPoint ?? point, point)) {
      paintPoint(stroke, next)
    }
    stroke.lastPoint = point
    setPreviewRows(new Map(stroke.rows))
  }

  const finishStroke = (pointerId: number) => {
    const stroke = strokeRef.current
    if (stroke === undefined || stroke.pointerId !== pointerId) {
      return
    }
    strokeRef.current = undefined
    setPreviewRows(new Map())
    const commands = [...stroke.rows.entries()]
      .filter(([characterIndex, rows]) =>
        rows.some((row, index) => row !== project.characters[characterIndex]?.rows[index]))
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

  return (
    <section className="bitmap-panel">
      <div className="bitmap-grid-toggles">
        <span>{viewport.columns}×{viewport.rows} characters</span>
        <label>
          <input
            type="checkbox"
            checked={showCharacterGrid}
            onChange={(event) => setShowCharacterGrid(event.currentTarget.checked)}
          />
          Character grid
        </label>
        <label>
          <input
            type="checkbox"
            checked={showPixelGrid}
            onChange={(event) => setShowPixelGrid(event.currentTarget.checked)}
          />
          Pixel grid
        </label>
      </div>
      <div className="bitmap-editor-body">
        <PixelSourcePicker
          mode="multicolour"
          selected={source}
          characterColour={undefined}
          characterColourTitle="CHAR colour comes from each observed screen cell"
          onChange={setSource}
        />
        <div className="bitmap-canvas-frame">
          <div
            className="bitmap-canvas-layer"
            style={{
              '--bitmap-aspect-ratio': `${nativeWidth} / ${nativeHeight}`,
              '--bitmap-cell-width': `${100 / viewport.columns}%`,
              '--bitmap-cell-height': `${100 / viewport.rows}%`,
              '--bitmap-pixel-width': `${100 / nativeWidth}%`,
              '--bitmap-pixel-height': `${100 / nativeHeight}%`,
            } as CSSProperties}
          >
            <canvas
              ref={canvasRef}
              width={nativeWidth}
              height={nativeHeight}
              aria-label={`Bitmap selection from ${screen.name}: row ${parsed.firstRow} to ${parsed.lastRow}, column ${parsed.firstColumn} to ${parsed.lastColumn}`}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={(event) => {
                if (event.button !== 0 && event.button !== 2) {
                  return
                }
                const point = pointAtPointer(event)
                if (point === undefined) {
                  return
                }
                event.preventDefault()
                event.currentTarget.setPointerCapture(event.pointerId)
                strokeRef.current = {
                  pointerId: event.pointerId,
                  source: event.button === 2 ? 'background' : source,
                  rows: new Map(),
                }
                extendStroke(point)
              }}
              onPointerMove={(event) => {
                if (strokeRef.current?.pointerId !== event.pointerId) {
                  return
                }
                const point = pointAtPointer(event)
                if (point !== undefined) {
                  extendStroke(point)
                }
              }}
              onPointerUp={(event) => {
                finishStroke(event.pointerId)
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  event.currentTarget.releasePointerCapture(event.pointerId)
                }
              }}
              onPointerCancel={(event) => finishStroke(event.pointerId)}
              onLostPointerCapture={(event) => finishStroke(event.pointerId)}
            />
            {showPixelGrid ? <div className="bitmap-pixel-grid" aria-hidden="true" /> : null}
            {showCharacterGrid ? <div className="bitmap-character-grid" aria-hidden="true" /> : null}
          </div>
        </div>
      </div>
      <p className="panel-hint">
        Left-drag paints the chosen VIC colour-register source; right-drag paints
        BG. Each tile follows its screen cell's CHAR colour and MC state. On a
        hires cell, BG/Border write 0 and CHAR/AUX write 1, as in the legacy
        editor. A stroke is one global undo step. Reused character numbers remain linked.
      </p>
    </section>
  )
}
