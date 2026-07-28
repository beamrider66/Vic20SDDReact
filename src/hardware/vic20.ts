import type { HardwareProfile } from './types'
import {
  VIC20_COLOUR_NAMES,
  VIC20_DEFAULT_PALETTE_IDS,
  VIC20_PALETTES,
} from './vic20Palettes'

export const VIC20_HARDWARE_PROFILE: HardwareProfile = {
  id: 'vic20',
  displayName: 'VIC-20',
  defaultScreen: {
    columns: 22,
    rows: 23,
  },
  palettes: VIC20_PALETTES,
  defaultPaletteIds: VIC20_DEFAULT_PALETTE_IDS,
  colourNames: VIC20_COLOUR_NAMES,
  character: {
    count: 256,
    width: 8,
    supportedHeights: [8, 16],
    foregroundRange: { minimum: 0, maximum: 7 },
    initialForeground: 6,
  },
  colourRegisters: [
    {
      id: 'background',
      label: 'Background',
      range: { minimum: 0, maximum: 15 },
      initialValue: 1,
    },
    {
      id: 'border',
      label: 'Border',
      range: { minimum: 0, maximum: 7 },
      initialValue: 3,
    },
    {
      id: 'auxiliary',
      label: 'Auxiliary',
      range: { minimum: 0, maximum: 15 },
      initialValue: 2,
    },
  ],
  colourCell: {
    valueRange: { minimum: 0, maximum: 15 },
    characterColourMask: 0b0111,
    multicolourMask: 0b1000,
  },
  multicolourPixelSelectors: {
    background: 0b00,
    border: 0b01,
    character: 0b10,
    auxiliary: 0b11,
  },
}
