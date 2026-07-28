import type { HardwareProfile } from './types'

export const VIC20_HARDWARE_PROFILE: HardwareProfile = {
  id: 'vic20',
  displayName: 'VIC-20',
  defaultScreen: {
    columns: 22,
    rows: 23,
  },
  palette: {
    PAL: [
      '#000000', '#ffffff', '#b61f21', '#4df0ff',
      '#b43fff', '#44e237', '#1a34ff', '#dcd71b',
      '#ca5400', '#e9b072', '#e79293', '#9af7fd',
      '#e09fff', '#8fe493', '#8290ff', '#e5de85',
    ],
    NTSC: [
      '#000000', '#ffffff', '#f91137', '#35f9f6',
      '#ff3cc6', '#3ceda9', '#0f57f7', '#fee963',
      '#fb6244', '#fbbfde', '#f3ace5', '#a8eadd',
      '#e6b8f7', '#abdda4', '#6ab3e7', '#f7daa5',
    ],
  },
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
