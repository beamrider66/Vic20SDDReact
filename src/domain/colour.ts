import type { HardwareProfile, PixelColourSource } from '../hardware/types'
import type { CharacterMode, ColourCell } from './types'

export const PIXEL_COLOUR_SOURCES: readonly PixelColourSource[] = [
  'background',
  'border',
  'character',
  'auxiliary',
]

export function encodeColourCell(
  hardware: HardwareProfile,
  characterColour: number,
  multicolour: boolean,
): number {
  const { minimum, maximum } = hardware.character.foregroundRange
  if (
    !Number.isInteger(characterColour) ||
    characterColour < minimum ||
    characterColour > maximum
  ) {
    throw new RangeError(
      `Character colour must be an integer from ${minimum} to ${maximum}`,
    )
  }

  return characterColour | (multicolour ? hardware.colourCell.multicolourMask : 0)
}

export function decodeColourCell(hardware: HardwareProfile, value: number): ColourCell {
  const { minimum, maximum } = hardware.colourCell.valueRange
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(
      `Colour RAM value must be an integer from ${minimum} to ${maximum}`,
    )
  }

  return {
    characterColour: value & hardware.colourCell.characterColourMask,
    multicolour: (value & hardware.colourCell.multicolourMask) !== 0,
  }
}

export function pixelSourceValue(
  hardware: HardwareProfile,
  source: PixelColourSource,
): number {
  return hardware.multicolourPixelSelectors[source]
}

export function pixelSourceFromValue(
  hardware: HardwareProfile,
  value: number,
): PixelColourSource {
  const source = PIXEL_COLOUR_SOURCES.find(
    (candidate) => hardware.multicolourPixelSelectors[candidate] === value,
  )
  if (source === undefined) {
    throw new RangeError(`Pixel selector ${value} is not defined by ${hardware.displayName}`)
  }
  return source
}

export function characterPixelSource(
  hardware: HardwareProfile,
  rowValue: number,
  column: number,
  mode: CharacterMode,
): PixelColourSource {
  if (mode === 'hires') {
    const mask = 1 << (hardware.character.width - 1 - column)
    return (rowValue & mask) === 0 ? 'background' : 'character'
  }
  const shift = hardware.character.width - 2 - column * 2
  return pixelSourceFromValue(hardware, (rowValue >> shift) & 0b11)
}
