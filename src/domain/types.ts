import type {
  GlobalColourRegister,
  HardwareId,
  PixelColourSource,
} from '../hardware/types'

export type { GlobalColourRegister, HardwareId, PixelColourSource } from '../hardware/types'

export const PROJECT_FORMAT_VERSION = 1 as const
export const DEFAULT_BACKGROUND_CHARACTER = 32
export const DEFAULT_KEYBOARD_CHARACTER_BASE = 0
export const MAX_PROJECT_SCREENS = 5
export const MAX_LOGICAL_SCREEN_CELLS = 1_048_576

export const MAX_TILE_CHAR_DIMENSION = 8
export const MAX_TILE_MAP_DIMENSION = 255
export const MAX_TILE_COUNT = 256
export const DEFAULT_TILE_CHAR_ROWS = 2
export const DEFAULT_TILE_CHAR_COLS = 2
export const DEFAULT_TILE_MAP_ROWS = 64
export const DEFAULT_TILE_MAP_COLS = 38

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

/**
 * A single tile: a small grid of character indices.
 * `charCells` is row-major, length = charRows * charCols.
 */
export interface Tile {
  charCells: number[]
}

/**
 * The tile set: the tile geometry (characters per tile) plus the collection
 * of defined tiles.
 */
export interface TileSet {
  charRows: number
  charCols: number
  tiles: Tile[]
}

/**
 * A tile map: a grid of tile indices. `cells` is row-major,
 * length = rows * cols.
 */
export interface TileMap {
  rows: number
  cols: number
  cells: number[]
}

export interface ProjectState {
  formatVersion: typeof PROJECT_FORMAT_VERSION
  name: string
  backgroundCharacter: number
  keyboardCharacterBase: number
  target: HardwareTarget
  registers: VicRegisters
  characters: CharacterBitmap[]
  screens: VicScreen[]
  tileSet: TileSet
  tileMap: TileMap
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
