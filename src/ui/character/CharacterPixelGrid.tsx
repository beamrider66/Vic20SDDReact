import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { characterPixelSource } from '../../domain/colour'
import type { PaintCharacterPixelCommand } from '../../domain/commands'
import type { CharacterMode, PixelColourSource } from '../../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { PIXEL_SOURCE_LABELS } from './characterTools'

export interface CharacterPixelGridProps {
  readonly characterIndex: number
  readonly mode: CharacterMode
  readonly source: PixelColourSource
  readonly characterColour: number
  readonly pixelSize: number
  readonly showGrid?: boolean
  readonly compact?: boolean
}

interface ActiveCharacterStroke {
  readonly pointerId: number
  readonly characterIndex: number
  readonly mode: CharacterMode
  readonly source: PixelColourSource
  readonly pixels: Map<string, PaintCharacterPixelCommand>
  lastPixel?: { readonly row: number; readonly column: number }
}

export function CharacterPixelGrid({
  characterIndex,
  mode,
  source,
  characterColour,
  pixelSize,
  showGrid = true,
  compact = false,
}: CharacterPixelGridProps) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const strokeRef = useRef<ActiveCharacterStroke | undefined>(undefined)
  const [strokePixels, setStrokePixels] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const hardware = getHardwareProfile(project.target.hardware)
  const character = project.characters[characterIndex]
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const columns = mode === 'hires'
    ? hardware.character.width
    : hardware.character.width / 2

  if (character === undefined) {
    return <p>Character {characterIndex} is unavailable.</p>
  }

  const sourceColour = (pixelSource: PixelColourSource): string => {
    const colourIndex = pixelSource === 'character'
      ? characterColour
      : project.registers[pixelSource]
    return palette[colourIndex] ?? '#000000'
  }

  const pixelAtPointer = (
    event: ReactPointerEvent<HTMLDivElement>,
  ): { row: number; column: number } | undefined => {
    const element = event.currentTarget.ownerDocument.elementFromPoint(
      event.clientX,
      event.clientY,
    )
    const button = element?.closest<HTMLButtonElement>('[data-character-pixel]')
    if (button === undefined || button === null || !event.currentTarget.contains(button)) {
      return undefined
    }
    const row = Number(button.dataset.pixelRow)
    const column = Number(button.dataset.pixelColumn)
    return Number.isInteger(row) && Number.isInteger(column)
      ? { row, column }
      : undefined
  }

  const extendStrokeTo = (row: number, column: number) => {
    const stroke = strokeRef.current
    if (stroke === undefined) {
      return
    }
    let currentRow = stroke.lastPixel?.row ?? row
    let currentColumn = stroke.lastPixel?.column ?? column
    const rowDistance = Math.abs(row - currentRow)
    const columnDistance = Math.abs(column - currentColumn)
    const rowStep = currentRow < row ? 1 : -1
    const columnStep = currentColumn < column ? 1 : -1
    let error = columnDistance - rowDistance
    let changed = false

    while (true) {
      const key = `${currentRow}-${currentColumn}`
      if (!stroke.pixels.has(key)) {
        stroke.pixels.set(key, {
          type: 'character/paint-pixel',
          characterIndex: stroke.characterIndex,
          row: currentRow,
          column: currentColumn,
          mode: stroke.mode,
          source: stroke.source,
        })
        changed = true
      }
      if (currentRow === row && currentColumn === column) {
        break
      }
      const doubledError = error * 2
      if (doubledError > -rowDistance) {
        error -= rowDistance
        currentColumn += columnStep
      }
      if (doubledError < columnDistance) {
        error += columnDistance
        currentRow += rowStep
      }
    }
    stroke.lastPixel = { row, column }
    if (changed) {
      setStrokePixels(new Set(stroke.pixels.keys()))
    }
  }

  const finishStroke = (pointerId: number) => {
    const stroke = strokeRef.current
    if (stroke === undefined || stroke.pointerId !== pointerId) {
      return
    }
    strokeRef.current = undefined
    setStrokePixels(new Set())
    if (stroke.pixels.size > 0) {
      session.execute(`Paint character ${stroke.characterIndex} stroke`, {
        type: 'project/batch',
        commands: [...stroke.pixels.values()],
      })
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return
    }
    const pixel = pixelAtPointer(event)
    if (pixel === undefined) {
      return
    }
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    strokeRef.current = {
      pointerId: event.pointerId,
      characterIndex,
      mode,
      source,
      pixels: new Map(),
    }
    extendStrokeTo(pixel.row, pixel.column)
  }

  return (
    <div className={`character-canvas-frame${compact ? ' compact' : ''}`}>
      <div
        className={`character-pixel-grid ${mode}${showGrid ? ' show-grid' : ''}`}
        style={{
          '--pixel-size': `${pixelSize}px`,
          '--pixel-columns': columns,
        } as CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerMove={(event) => {
          if (strokeRef.current?.pointerId !== event.pointerId) {
            return
          }
          const pixel = pixelAtPointer(event)
          if (pixel !== undefined) {
            extendStrokeTo(pixel.row, pixel.column)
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
      >
        {character.rows.flatMap((rowValue, row) =>
          Array.from({ length: columns }, (_, column) => {
            const pixelSource = characterPixelSource(
              hardware,
              rowValue,
              column,
              mode,
            )
            const pixelKey = `${row}-${column}`
            const displayedSource = strokePixels.has(pixelKey)
              ? (strokeRef.current?.source ?? source)
              : pixelSource
            return (
              <button
                type="button"
                key={pixelKey}
                data-character-pixel="true"
                data-pixel-row={row}
                data-pixel-column={column}
                aria-label={`Row ${row}, column ${column}: ${PIXEL_SOURCE_LABELS[pixelSource]}`}
                title={`${PIXEL_SOURCE_LABELS[pixelSource]} — paint ${PIXEL_SOURCE_LABELS[source]}`}
                style={{ backgroundColor: sourceColour(displayedSource) }}
                onClick={(event) => {
                  if (event.detail === 0) {
                    session.execute(`Paint character ${characterIndex}`, {
                      type: 'character/paint-pixel',
                      characterIndex,
                      row,
                      column,
                      mode,
                      source,
                    })
                  }
                }}
              />
            )
          }),
        )}
      </div>
    </div>
  )
}
