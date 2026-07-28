import type { HardwareProfile, PixelColourSource } from '../hardware/types'
import type { ColourCell } from './types'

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
