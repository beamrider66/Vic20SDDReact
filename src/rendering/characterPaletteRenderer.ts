import { characterPixelSource } from '../domain/colour'
import type {
  CharacterMode,
  PixelColourSource,
  ProjectSnapshot,
} from '../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../hardware'
import {
  BLACK_RGB,
  fillPixelBuffer,
  parseHexColour,
  writePixel,
  type RgbColour,
} from './pixelBuffer'

export const CHARACTER_PALETTE_COLUMNS = 16
export const CHARACTER_TILE_PADDING = 1

export interface CharacterPaletteOptions {
  readonly mode: CharacterMode
  readonly characterColour: number
  readonly selectedIndex: number
}

export interface CharacterPaletteSize {
  readonly width: number
  readonly height: number
  readonly tileWidth: number
  readonly tileHeight: number
  readonly rows: number
}

export function characterPaletteSize(
  characterCount: number,
  characterWidth: number,
  characterHeight: number,
): CharacterPaletteSize {
  const tileWidth = characterWidth + CHARACTER_TILE_PADDING * 2
  const tileHeight = characterHeight + CHARACTER_TILE_PADDING * 2
  const rows = Math.ceil(characterCount / CHARACTER_PALETTE_COLUMNS)
  return {
    width: CHARACTER_PALETTE_COLUMNS * tileWidth,
    height: rows * tileHeight,
    tileWidth,
    tileHeight,
    rows,
  }
}

export function characterAtPalettePoint(
  x: number,
  y: number,
  characterCount: number,
  characterWidth: number,
  characterHeight: number,
): number | undefined {
  const size = characterPaletteSize(characterCount, characterWidth, characterHeight)
  const column = Math.floor(x / size.tileWidth)
  const row = Math.floor(y / size.tileHeight)
  const index = row * CHARACTER_PALETTE_COLUMNS + column
  return column >= 0 &&
    column < CHARACTER_PALETTE_COLUMNS &&
    row >= 0 &&
    row < size.rows &&
    index < characterCount
    ? index
    : undefined
}

function sourceColour(
  project: ProjectSnapshot,
  palette: readonly RgbColour[],
  source: PixelColourSource,
  characterColour: number,
): RgbColour {
  const index = source === 'character'
    ? characterColour
    : project.registers[source]
  return palette[index] ?? BLACK_RGB
}

export function drawCharacterPalette(
  context: CanvasRenderingContext2D,
  project: ProjectSnapshot,
  options: CharacterPaletteOptions,
): CharacterPaletteSize {
  const hardware = getHardwareProfile(project.target.hardware)
  const width = hardware.character.width
  const height = project.target.characterHeight
  const size = characterPaletteSize(project.characters.length, width, height)
  const palette = getHardwarePalette(hardware, project.target.paletteId)
    .colours.map(parseHexColour)
  const image = context.createImageData(size.width, size.height)
  fillPixelBuffer(image.data, parseHexColour('#171b24'))

  project.characters.forEach((character, characterIndex) => {
    const tileColumn = characterIndex % CHARACTER_PALETTE_COLUMNS
    const tileRow = Math.floor(characterIndex / CHARACTER_PALETTE_COLUMNS)
    const originX = tileColumn * size.tileWidth + CHARACTER_TILE_PADDING
    const originY = tileRow * size.tileHeight + CHARACTER_TILE_PADDING
    const pixelColumns = options.mode === 'multicolour' ? width / 2 : width
    const pixelWidth = options.mode === 'multicolour' ? 2 : 1

    character.rows.forEach((rowValue, row) => {
      for (let column = 0; column < pixelColumns; column += 1) {
        const source = characterPixelSource(
          hardware,
          rowValue,
          column,
          options.mode,
        )
        writePixel(
          image.data,
          size.width,
          originX + column * pixelWidth,
          originY + row,
          pixelWidth,
          sourceColour(project, palette, source, options.characterColour),
        )
      }
    })
  })

  context.imageSmoothingEnabled = false
  context.putImageData(image, 0, 0)
  const selectedColumn = options.selectedIndex % CHARACTER_PALETTE_COLUMNS
  const selectedRow = Math.floor(options.selectedIndex / CHARACTER_PALETTE_COLUMNS)
  context.strokeStyle = '#ffffff'
  context.lineWidth = 1
  context.strokeRect(
    selectedColumn * size.tileWidth + 0.5,
    selectedRow * size.tileHeight + 0.5,
    size.tileWidth - 1,
    size.tileHeight - 1,
  )
  return size
}
