import {
  characterPixelSource,
  decodeColourCell,
} from '../domain/colour'
import type {
  PixelColourSource,
  ProjectSnapshot,
} from '../domain/types'
import { getHardwareProfile } from '../hardware'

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

interface RgbColour {
  readonly red: number
  readonly green: number
  readonly blue: number
}

function parseHexColour(value: string | undefined): RgbColour {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value ?? '')
  if (match === null) {
    return { red: 0, green: 0, blue: 0 }
  }
  return {
    red: Number.parseInt(match[1]!, 16),
    green: Number.parseInt(match[2]!, 16),
    blue: Number.parseInt(match[3]!, 16),
  }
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
  return palette[colourIndex] ?? { red: 0, green: 0, blue: 0 }
}

function writePixel(
  data: Uint8ClampedArray,
  canvasWidth: number,
  x: number,
  y: number,
  pixelWidth: number,
  colour: RgbColour,
): void {
  for (let offset = 0; offset < pixelWidth; offset += 1) {
    const index = (y * canvasWidth + x + offset) * 4
    data[index] = colour.red
    data[index + 1] = colour.green
    data[index + 2] = colour.blue
    data[index + 3] = 255
  }
}

export function drawScreenViewport(
  context: CanvasRenderingContext2D,
  project: ProjectSnapshot,
  screenIndex: number,
  requestedViewport: ScreenViewport,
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
            viewColumn * width + pixelColumn * pixelWidth,
            viewRow * height + characterRow,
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
