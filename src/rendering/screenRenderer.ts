import {
  characterPixelSource,
  decodeColourCell,
} from '../domain/colour'
import type {
  PixelColourSource,
  ProjectSnapshot,
} from '../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../hardware'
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

export interface ScreenCellOverride {
  readonly character?: number
  readonly characterColour?: number
  readonly multicolour?: boolean
}

export const MAX_SCREEN_VIEWPORT_COLUMNS = 128
export const MAX_SCREEN_VIEWPORT_ROWS = 128
export const MAX_SCREEN_VIEWPORT_CELLS = 4_096

export function fitScreenViewportToLogicalScreen(
  screenColumns: number,
  screenRows: number,
): ScreenViewport {
  return clampScreenViewport(
    {
      column: 0,
      row: 0,
      columns: screenColumns,
      rows: screenRows,
    },
    screenColumns,
    screenRows,
  )
}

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

function drawCrossedBox(
  data: Uint8ClampedArray,
  canvasWidth: number,
  cellX: number,
  cellY: number,
  cellWidth: number,
  cellHeight: number,
  colour: RgbColour,
): void {
  const insetX = cellWidth > 2 ? 1 : 0
  const insetY = cellHeight > 2 ? 1 : 0
  const width = Math.max(1, cellWidth - insetX * 2)
  const height = Math.max(1, cellHeight - insetY * 2)
  const left = cellX + insetX
  const top = cellY + insetY
  const right = left + width - 1

  writePixel(data, canvasWidth, left, top, width, colour)
  if (height > 1) {
    writePixel(data, canvasWidth, left, top + height - 1, width, colour)
  }

  for (let row = 0; row < height; row += 1) {
    const y = top + row
    writePixel(data, canvasWidth, left, y, 1, colour)
    writePixel(data, canvasWidth, right, y, 1, colour)
    const diagonalOffset = height === 1
      ? 0
      : Math.round((row * (width - 1)) / (height - 1))
    writePixel(data, canvasWidth, left + diagonalOffset, y, 1, colour)
    writePixel(data, canvasWidth, right - diagonalOffset, y, 1, colour)
  }
}

export function drawScreenViewport(
  context: CanvasRenderingContext2D,
  project: ProjectSnapshot,
  screenIndex: number,
  requestedViewport: ScreenViewport,
  viewMode: ScreenViewMode = 'normal',
  cellOverrides?: ReadonlyMap<number, ScreenCellOverride>,
  characterRowOverrides?: ReadonlyMap<number, readonly number[]>,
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
  const palette = getHardwarePalette(hardware, project.target.paletteId)
    .colours.map(parseHexColour)
  const image = context.createImageData(canvasWidth, canvasHeight)
  context.imageSmoothingEnabled = false

  for (let viewRow = 0; viewRow < viewport.rows; viewRow += 1) {
    for (let viewColumn = 0; viewColumn < viewport.columns; viewColumn += 1) {
      const screenColumn = viewport.column + viewColumn
      const screenRow = viewport.row + viewRow
      const cellIndex = screenRow * project.target.columns + screenColumn
      const override = cellOverrides?.get(cellIndex)
      const characterIndex = override?.character ??
        screen.characterRam[cellIndex] ?? 0
      const character = project.characters[characterIndex]
      const storedColourCell = decodeColourCell(
        hardware,
        screen.colourRam[cellIndex] ?? 0,
      )
      const colourCell = {
        characterColour: override?.characterColour ??
          storedColourCell.characterColour,
        multicolour: override?.multicolour ?? storedColourCell.multicolour,
      }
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
          drawCrossedBox(
            image.data,
            canvasWidth,
            cellX,
            cellY,
            width,
            height,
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
        const rowValue = characterRowOverrides?.get(characterIndex)?.[characterRow] ??
          character.rows[characterRow] ?? 0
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
