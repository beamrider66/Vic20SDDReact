export type HardwareId = 'vic20'
export type GlobalColourRegister = 'background' | 'border' | 'auxiliary'
export type PixelColourSource =
  | 'background'
  | 'border'
  | 'character'
  | 'auxiliary'

export interface IntegerRange {
  readonly minimum: number
  readonly maximum: number
}

export interface HardwareColourRegister {
  readonly id: GlobalColourRegister
  readonly label: string
  readonly range: IntegerRange
  readonly initialValue: number
}

export interface HardwareProfile {
  readonly id: HardwareId
  readonly displayName: string
  readonly defaultScreen: {
    readonly columns: number
    readonly rows: number
  }
  readonly palette: Readonly<Record<'PAL' | 'NTSC', readonly string[]>>
  readonly character: {
    readonly count: number
    readonly width: 8
    readonly supportedHeights: readonly (8 | 16)[]
    readonly foregroundRange: IntegerRange
    readonly initialForeground: number
  }
  readonly colourRegisters: readonly HardwareColourRegister[]
  readonly colourCell: {
    readonly valueRange: IntegerRange
    readonly characterColourMask: number
    readonly multicolourMask: number
  }
  readonly multicolourPixelSelectors: Readonly<Record<PixelColourSource, number>>
}
