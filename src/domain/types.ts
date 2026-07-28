import type {
  GlobalColourRegister,
  HardwareId,
  PixelColourSource,
} from '../hardware/types'

export type { GlobalColourRegister, HardwareId, PixelColourSource } from '../hardware/types'

export const PROJECT_FORMAT_VERSION = 1 as const
export const DEFAULT_BACKGROUND_CHARACTER = 32
export const MAX_PROJECT_SCREENS = 5
export const MAX_LOGICAL_SCREEN_CELLS = 1_048_576

export type VideoStandard = 'PAL' | 'NTSC'
export type CharacterHeight = 8 | 16
export type CharacterMode = 'hires' | 'multicolour'
export interface HardwareTarget {
  hardware: HardwareId
  videoStandard: VideoStandard
  paletteId: string
  columns: number
  rows: number
  characterHeight: CharacterHeight
}

export interface VicRegisters {
  background: number
  border: number
  auxiliary: number
  inverted: boolean
}

export interface CharacterBitmap {
  rows: number[]
}

export interface VicScreen {
  id: string
  name: string
  characterRam: number[]
  colourRam: number[]
}

export interface ProjectState {
  formatVersion: typeof PROJECT_FORMAT_VERSION
  name: string
  backgroundCharacter: number
  target: HardwareTarget
  registers: VicRegisters
  characters: CharacterBitmap[]
  screens: VicScreen[]
}

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly unknown[]
    ? { readonly [Index in keyof T]: DeepReadonly<T[Index]> }
    : T extends object
      ? { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
      : T

export type ProjectSnapshot = DeepReadonly<ProjectState>

export interface ColourCell {
  readonly characterColour: number
  readonly multicolour: boolean
}
