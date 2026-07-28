import type { HardwarePaletteDefinition } from './types'

// Names follow VICE src/vic20/vic-color.c rather than browser-generic names.
export const VIC20_COLOUR_NAMES = [
  'Black',
  'White',
  'Red',
  'Cyan',
  'Purple',
  'Green',
  'Blue',
  'Yellow',
  'Orange',
  'Light Orange',
  'Pink',
  'Light Cyan',
  'Light Purple',
  'Light Green',
  'Light Blue',
  'Light Yellow',
] as const

// RGB values are transcribed from the VICE VIC-20 .vpl files. The final
// Legacy Original entry preserves the first palette from the old designer.
export const VIC20_PALETTES: readonly HardwarePaletteDefinition[] = [
  {
    id: 'mike-pal',
    label: 'Mike (PAL)',
    source: 'VICE data/VIC20/mike-pal.vpl',
    colours: [
      '#000000', '#ffffff', '#b61f21', '#4df0ff',
      '#b43fff', '#44e237', '#1a34ff', '#dcd71b',
      '#ca5400', '#e9b072', '#e79293', '#9af7fd',
      '#e09fff', '#8fe493', '#8290ff', '#e5de85',
    ],
  },
  {
    id: 'mike-ntsc',
    label: 'Mike (NTSC)',
    source: 'VICE data/VIC20/mike-ntsc.vpl',
    colours: [
      '#000000', '#ffffff', '#f91137', '#35f9f6',
      '#ff3cc6', '#3ceda9', '#0f57f7', '#fee963',
      '#fb6244', '#fbbfde', '#f3ace5', '#a8eadd',
      '#e6b8f7', '#abdda4', '#6ab3e7', '#f7daa5',
    ],
  },
  {
    id: 'colodore_vic',
    label: 'Colodore (PAL)',
    source: 'VICE data/VIC20/colodore_vic.vpl',
    colours: [
      '#000000', '#ffffff', '#6d2327', '#a0fef8',
      '#8e3c97', '#7eda75', '#252390', '#ffff86',
      '#a4643b', '#ffc8a1', '#f2a7ab', '#dbffff',
      '#ffb4ff', '#d7ffce', '#9d9aff', '#ffffc9',
    ],
  },
  {
    id: 'vice',
    label: 'VICE',
    source: 'VICE data/VIC20/vice.vpl',
    colours: [
      '#000000', '#ffffff', '#f00000', '#00f0f0',
      '#600060', '#00a000', '#0000f0', '#d0d000',
      '#c0a000', '#ffa000', '#f08080', '#00ffff',
      '#ff00ff', '#00ff00', '#00a0ff', '#ffff00',
    ],
  },
  {
    id: 'palette-6561-101-v1',
    label: 'PALette 6561-101_v1',
    source: 'VICE 3.10 VIC20/PALette.vpl',
    colours: [
      '#000000', '#ffffff', '#972a2e', '#64e3de',
      '#ad3cbf', '#5cdc54', '#4032b9', '#d7e745',
      '#ba6a24', '#e1b996', '#daa3a5', '#b6f6f3',
      '#dea6e8', '#b2f3af', '#a69ee2', '#f4fcab',
    ],
  },
  {
    id: 'legacy-original',
    label: 'Legacy Original',
    source: 'Vic20 Screen Designer palleteOrg',
    colours: [
      '#000000', '#ffffff', '#782922', '#87d6dd',
      '#a95fb6', '#56a049', '#40318e', '#bfce73',
      '#aa7448', '#eab488', '#b86962', '#c7ffff',
      '#e99ff6', '#94e088', '#8071cc', '#feffb3',
    ],
  },
]

export const VIC20_DEFAULT_PALETTE_IDS = {
  PAL: 'mike-pal',
  NTSC: 'mike-ntsc',
} as const
