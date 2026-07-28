import type { ColourCell, PixelColourSource } from './types'

export const CHARACTER_COLOUR_MASK = 0b0111
export const MULTICOLOUR_MASK = 0b1000

const MULTICOLOUR_SOURCE_VALUE: Readonly<Record<PixelColourSource, number>> = {
  background: 0b00,
  border: 0b01,
  character: 0b10,
  auxiliary: 0b11,
}

export function encodeColourCell(
  characterColour: number,
  multicolour: boolean,
): number {
  if (!Number.isInteger(characterColour) || characterColour < 0 || characterColour > 7) {
    throw new RangeError('Character colour must be an integer from 0 to 7')
  }

  return characterColour | (multicolour ? MULTICOLOUR_MASK : 0)
}

export function decodeColourCell(value: number): ColourCell {
  if (!Number.isInteger(value) || value < 0 || value > 15) {
    throw new RangeError('Colour RAM value must be an integer from 0 to 15')
  }

  return {
    characterColour: value & CHARACTER_COLOUR_MASK,
    multicolour: (value & MULTICOLOUR_MASK) !== 0,
  }
}

export function pixelSourceValue(source: PixelColourSource): number {
  return MULTICOLOUR_SOURCE_VALUE[source]
}

