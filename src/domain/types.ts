export const PROJECT_FORMAT_VERSION = 1 as const
export const VIC_CHARACTER_COUNT = 256
export const VIC_CHARACTER_WIDTH = 8
export const VIC_STANDARD_COLUMNS = 22
export const VIC_STANDARD_ROWS = 23
export const VIC_MAX_SCREENS = 5

export type VideoStandard = 'PAL' | 'NTSC'
export type CharacterHeight = 8 | 16
export type CharacterMode = 'hires' | 'multicolour'
export type GlobalColourRegister = 'background' | 'border' | 'auxiliary'
export type PixelColourSource =
  | 'background'
  | 'border'
  | 'character'
  | 'auxiliary'

export interface VicTarget {
  profile: 'standard'
  videoStandard: VideoStandard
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
  target: VicTarget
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
