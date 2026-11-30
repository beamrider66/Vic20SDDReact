import { decodeColourCell, pixelSourceValue } from '../../domain/colour'
import type { PixelColourSource, ProjectSnapshot } from '../../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../../hardware'
import {
  bitmapCoordinatesUseMulticolourPixels,
  type BitmapBuffer,
  type BitmapRect,
} from './bitmapOperations'
import type { BitmapEditorConfig } from './bitmapSelection'

interface RgbaPixels { readonly width: number; readonly height: number; readonly data: Uint8ClampedArray }
type BitmapScreen = ProjectSnapshot['screens'][number]

function rgb(hex: string): readonly number[] {
  return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16))
}

export function convertImageToBitmapBuffer(
  image: RgbaPixels,
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  selection: BitmapRect,
  dither: boolean,
): BitmapBuffer {
  if (image.width !== selection.width || image.height !== selection.height) {
    throw new RangeError('Import image dimensions must match the pixel selection')
  }
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const work = Array.from(image.data, Number)
  const bits = Array.from({ length: image.width * image.height }, () => 0)
  const sources: readonly PixelColourSource[] = ['background', 'border', 'character', 'auxiliary']
  const multicolourCoordinates = bitmapCoordinatesUseMulticolourPixels(
    project,
    screen,
    config,
  )
  const pixelColumnsPerCell = multicolourCoordinates
    ? hardware.character.width / 2
    : hardware.character.width

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const absoluteX = selection.x + x
      const absoluteY = selection.y + y
      const cellColumn = Math.floor(absoluteX / pixelColumnsPerCell)
      const cellRow = Math.floor(absoluteY / project.target.characterHeight)
      const cellIndex = (config.firstRow + cellRow) * project.target.columns +
        config.firstColumn + cellColumn
      const colourCell = decodeColourCell(hardware, screen.colourRam[cellIndex] ?? 0)
      const allowed = colourCell.multicolour ? sources : ['background', 'character'] as const
      const colours = allowed.map((source) => rgb(palette[
        source === 'background' ? project.registers.background
          : source === 'border' ? project.registers.border
            : source === 'auxiliary' ? project.registers.auxiliary
              : colourCell.characterColour
      ] ?? '#000000'))
      const pixel = (y * image.width + x) * 4
      let best = 0
      let bestDistance = Number.POSITIVE_INFINITY
      colours.forEach((colour, index) => {
        const distance = colour.reduce((sum, value, channel) =>
          sum + (work[pixel + channel]! - value) ** 2, 0)
        if (distance < bestDistance) { best = index; bestDistance = distance }
      })
      const source = allowed[best]!
      const selector = pixelSourceValue(hardware, source)
      if (multicolourCoordinates) {
        bits[y * image.width + x] = selector
      } else if (colourCell.multicolour) {
        bits[y * image.width + x] =
          (selector >> (1 - (absoluteX % 2))) & 1
      } else {
        bits[y * image.width + x] = selector >= 2 ? 1 : 0
      }
      if (dither) {
        const chosen = colours[best]!
        for (let channel = 0; channel < 3; channel += 1) {
          const error = work[pixel + channel]! - chosen[channel]!
          for (const [dx, dy, weight] of [
            [1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1],
          ] as const) {
            const nx = x + dx, ny = y + dy
            if (nx >= 0 && nx < image.width && ny < image.height) {
              const target = (ny * image.width + nx) * 4 + channel
              work[target] = Math.max(0, Math.min(255, work[target]! + error * weight / 16))
            }
          }
        }
      }
    }
  }
  return { width: image.width, height: image.height, bits }
}
