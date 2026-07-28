import {
  characterPixelSource,
  decodeColourCell,
} from '../domain/colour'
import type {
  PixelColourSource,
  ProjectSnapshot,
} from '../domain/types'
import { getHardwareProfile } from '../hardware'
import {
  BLACK_RGB,
  parseHexColour,
  writePixel,
  type RgbColour,
} from './pixelBuffer'

const WHITE_RGB: RgbColour = { red: 255, green: 255, blue: 255 }

export interface ScreenViewport {
  readonly column: number
  readonly row: number
  readonly columns: number
  readonly rows: number
}

export interface ScreenCellLocation {
  readonly column: number
  readonly row: number
  readonly index: number
}

export type ScreenViewMode = 'normal' | 'colour-map' | 'mc-state'

export const MAX_SCREEN_VIEWPORT_COLUMNS = 128
export const MAX_SCREEN_VIEWPORT_ROWS = 128
export const MAX_SCREEN_VIEWPORT_CELLS = 4_096

export function clampScreenViewport(
  viewport: ScreenViewport,
  screenColumns: number,
  screenRows: number,
): ScreenViewport {
  const columns = Math.max(1, Math.min(
    Math.trunc(viewport.columns),
    screenColumns,
    MAX_SCREEN_VIEWPORT_COLUMNS,
  ))
  const rows = Math.max(1, Math.min(
    Math.trunc(viewport.rows),
    screenRows,
    MAX_SCREEN_VIEWPORT_ROWS,
    Math.floor(MAX_SCREEN_VIEWPORT_CELLS / columns),
  ))
  return {
    column: Math.max(0, Math.min(Math.trunc(viewport.column), screenColumns - columns)),
    row: Math.max(0, Math.min(Math.trunc(viewport.row), screenRows - rows)),
    columns,
    rows,
  }
}

export function screenCellAtCanvasPoint(
  x: number,
  y: number,
  viewport: ScreenViewport,
  characterWidth: number,
  characterHeight: number,
  screenColumns: number,
): ScreenCellLocation | undefined {
  const localColumn = Math.floor(x / characterWidth)
  const localRow = Math.floor(y / characterHeight)
  if (
    localColumn < 0 ||
    localRow < 0 ||
    localColumn >= viewport.columns ||
    localRow >= viewport.rows
  ) {
    return undefined
  }
  const column = viewport.column + localColumn
  const row = viewport.row + localRow
  return { column, row, index: row * screenColumns + column }
}

function colourForSource(
  project: ProjectSnapshot,
  palette: readonly RgbColour[],
  source: PixelColourSource,
  characterColour: number,
): RgbColour {
  const colourIndex = source === 'character'
    ? characterColour
    : project.registers[source]
  return palette[colourIndex] ?? BLACK_RGB
}

function fillRectangle(
  data: Uint8ClampedArray,
  canvasWidth: number,
  x: number,
  y: number,
  width: number,
  height: number,
  colour: RgbColour,
): void {
  for (let row = 0; row < height; row += 1) {
    writePixel(data, canvasWidth, x, y + row, width, colour)
  }
}

export function drawScreenViewport(
  context: CanvasRenderingContext2D,
  project: ProjectSnapshot,
  screenIndex: number,
  requestedViewport: ScreenViewport,
  viewMode: ScreenViewMode = 'normal',
): ScreenViewport {
  const hardware = getHardwareProfile(project.target.hardware)
  const viewport = clampScreenViewport(
    requestedViewport,
    project.target.columns,
    project.target.rows,
  )
  const screen = project.screens[screenIndex]
  if (screen === undefined) {
    throw new RangeError(`Screen ${screenIndex} does not exist`)
  }

  const width = hardware.character.width
  const height = project.target.characterHeight
  const canvasWidth = viewport.columns * width
  const canvasHeight = viewport.rows * height
  const palette = hardware.palette[project.target.videoStandard].map(parseHexColour)
  const image = context.createImageData(canvasWidth, canvasHeight)
  context.imageSmoothingEnabled = false

  for (let viewRow = 0; viewRow < viewport.rows; viewRow += 1) {
    for (let viewColumn = 0; viewColumn < viewport.columns; viewColumn += 1) {
      const screenColumn = viewport.column + viewColumn
      const screenRow = viewport.row + viewRow
      const cellIndex = screenRow * project.target.columns + screenColumn
      const characterIndex = screen.characterRam[cellIndex] ?? 0
      const character = project.characters[characterIndex]
      const colourCell = decodeColourCell(hardware, screen.colourRam[cellIndex] ?? 0)
      const cellX = viewColumn * width
      const cellY = viewRow * height

      if (viewMode === 'colour-map') {
        fillRectangle(
          image.data,
          canvasWidth,
          cellX,
          cellY,
          width,
          height,
          palette[colourCell.characterColour] ?? BLACK_RGB,
        )
        continue
      }

      if (viewMode === 'mc-state') {
        fillRectangle(
          image.data,
          canvasWidth,
          cellX,
          cellY,
          width,
          height,
          BLACK_RGB,
        )
        if (colourCell.multicolour) {
          const markerWidth = Math.min(4, width)
          const markerHeight = Math.min(4, height)
          fillRectangle(
            image.data,
            canvasWidth,
            cellX + Math.min(2, width - markerWidth),
            cellY + Math.min(2, height - markerHeight),
            markerWidth,
            markerHeight,
            WHITE_RGB,
          )
        }
        continue
      }

      if (character === undefined) {
        continue
      }

      const mode = colourCell.multicolour ? 'multicolour' : 'hires'
      const pixelColumns = mode === 'multicolour' ? width / 2 : width
      const pixelWidth = mode === 'multicolour' ? 2 : 1
      for (let characterRow = 0; characterRow < height; characterRow += 1) {
        const rowValue = character.rows[characterRow] ?? 0
        for (let pixelColumn = 0; pixelColumn < pixelColumns; pixelColumn += 1) {
          const source = characterPixelSource(
            hardware,
            rowValue,
            pixelColumn,
            mode,
          )
          const colour = colourForSource(
            project,
            palette,
            source,
            colourCell.characterColour,
          )
          writePixel(
            image.data,
            canvasWidth,
            cellX + pixelColumn * pixelWidth,
            cellY + characterRow,
            pixelWidth,
            colour,
          )
        }
      }
    }
  }

  context.putImageData(image, 0, 0)
  return viewport
}
