import {
  PROJECT_FORMAT_VERSION,
  DEFAULT_BACKGROUND_CHARACTER,
  DEFAULT_KEYBOARD_CHARACTER_BASE,
  MAX_PROJECT_SCREENS,
  MAX_LOGICAL_SCREEN_CELLS,
  MAX_TILE_CHAR_DIMENSION,
  MAX_TILE_MAP_DIMENSION,
  DEFAULT_TILE_CHAR_ROWS,
  DEFAULT_TILE_CHAR_COLS,
  DEFAULT_TILE_MAP_ROWS,
  DEFAULT_TILE_MAP_COLS,
  type CharacterBitmap,
  type CharacterHeight,
  type ProjectState,
  type Tile,
  type TileMap,
  type TileSet,
  type VicScreen,
  type VideoStandard,
} from './types'
import { VIC20_HARDWARE_PROFILE } from '../hardware/vic20'
import {
  getVic20UppercaseRomCharacter,
  vic20ScreenCodeForText,
} from '../hardware/vic20Rom'

export type CharacterTemplate = 'vic20-rom' | 'blank'
export type ScreenTemplate = 'welcome' | 'blank'

export const DEFAULT_PROJECT_NAME = 'Untitled'

export interface CreateProjectOptions {
  readonly name?: string
  readonly videoStandard?: VideoStandard
  readonly paletteId?: string
  readonly columns?: number
  readonly rows?: number
  readonly characterHeight?: CharacterHeight
  readonly characterTemplate?: CharacterTemplate
  readonly screenTemplate?: ScreenTemplate
  readonly screenCount?: number
  readonly backgroundCharacter?: number
  readonly keyboardCharacterBase?: number
  readonly tileCharRows?: number
  readonly tileCharCols?: number
  readonly tileMapRows?: number
  readonly tileMapCols?: number
}

export function createBlankCharacter(height: CharacterHeight): CharacterBitmap {
  return { rows: Array.from({ length: height }, () => 0) }
}

export function createBlankScreen(
  id: string,
  name: string,
  columns: number,
  rows: number,
  characterColour = VIC20_HARDWARE_PROFILE.character.initialForeground,
  backgroundCharacter = DEFAULT_BACKGROUND_CHARACTER,
): VicScreen {
  assertSupportedScreenGeometry(columns, rows)
  if (
    !Number.isInteger(backgroundCharacter) ||
    backgroundCharacter < 0 ||
    backgroundCharacter >= VIC20_HARDWARE_PROFILE.character.count
  ) {
    throw new RangeError(
      `Background character must be an integer from 0 to ${VIC20_HARDWARE_PROFILE.character.count - 1}`,
    )
  }
  const cellCount = columns * rows

  return {
    id,
    name,
    characterRam: Array.from({ length: cellCount }, () => backgroundCharacter),
    colourRam: Array.from({ length: cellCount }, () => characterColour),
  }
}

export function assertTileGeometry(
  charRows: number,
  charCols: number,
  mapRows: number,
  mapCols: number,
): void {
  if (
    !Number.isInteger(charRows) ||
    charRows < 1 ||
    charRows > MAX_TILE_CHAR_DIMENSION
  ) {
    throw new RangeError(
      `Tile character rows must be an integer from 1 to ${MAX_TILE_CHAR_DIMENSION}`,
    )
  }
  if (
    !Number.isInteger(charCols) ||
    charCols < 1 ||
    charCols > MAX_TILE_CHAR_DIMENSION
  ) {
    throw new RangeError(
      `Tile character columns must be an integer from 1 to ${MAX_TILE_CHAR_DIMENSION}`,
    )
  }
  if (
    !Number.isInteger(mapRows) ||
    mapRows < 1 ||
    mapRows > MAX_TILE_MAP_DIMENSION
  ) {
    throw new RangeError(
      `Tile map rows must be an integer from 1 to ${MAX_TILE_MAP_DIMENSION}`,
    )
  }
  if (
    !Number.isInteger(mapCols) ||
    mapCols < 1 ||
    mapCols > MAX_TILE_MAP_DIMENSION
  ) {
    throw new RangeError(
      `Tile map columns must be an integer from 1 to ${MAX_TILE_MAP_DIMENSION}`,
    )
  }
}

export function createBlankTile(charRows: number, charCols: number): Tile {
  return { charCells: Array.from({ length: charRows * charCols }, () => 0) }
}

export function createDefaultTileSet(
  charRows = DEFAULT_TILE_CHAR_ROWS,
  charCols = DEFAULT_TILE_CHAR_COLS,
): TileSet {
  return {
    charRows,
    charCols,
    tiles: [createBlankTile(charRows, charCols)],
  }
}

export function createDefaultTileMap(
  rows = DEFAULT_TILE_MAP_ROWS,
  cols = DEFAULT_TILE_MAP_COLS,
): TileMap {
  return {
    rows,
    cols,
    cells: Array.from({ length: rows * cols }, () => 0),
  }
}

function createRomCharacter(
  index: number,
  height: CharacterHeight,
): CharacterBitmap {
  const romRows = getVic20UppercaseRomCharacter(index)
  return {
    rows: Array.from({ length: height }, (_, row) => romRows[row] ?? 0),
  }
}

function addWelcomeText(screen: VicScreen, columns: number, rows: number): void {
  const title = '** VIC 20 SCREEN DESIGNER **'
  const textLines = title.length <= columns
    ? [title, '', 'READY']
    : ['** VIC 20 SCREEN **', '** DESIGNER **', '', 'READY']
  const lines: readonly {
    readonly characters: readonly number[]
  }[] = [
    ...textLines.map((line) => ({
      characters: Array.from(line, vic20ScreenCodeForText),
    })),
    { characters: [160] },
  ]
  lines.forEach((line, lineIndex) => {
    const row = lineIndex
    if (row >= rows) {
      return
    }
    const visibleCharacters = line.characters.slice(0, columns)
    visibleCharacters.forEach((character, characterIndex) => {
      const cellIndex = row * columns + characterIndex
      screen.characterRam[cellIndex] = character
      screen.colourRam[cellIndex] =
        VIC20_HARDWARE_PROFILE.character.initialForeground
    })
  })
}

export function assertSupportedScreenGeometry(columns: number, rows: number): void {
  if (!Number.isInteger(columns) || columns < 1) {
    throw new RangeError('Screen columns must be a positive integer')
  }
  if (!Number.isInteger(rows) || rows < 1) {
    throw new RangeError('Screen rows must be a positive integer')
  }
  if (columns * rows > MAX_LOGICAL_SCREEN_CELLS) {
    throw new RangeError(
      `Logical screen may contain at most ${MAX_LOGICAL_SCREEN_CELLS} cells`,
    )
  }
}

export function createDefaultProject(
  options: CreateProjectOptions = {},
): ProjectState {
  const columns = options.columns ?? VIC20_HARDWARE_PROFILE.defaultScreen.columns
  const rows = options.rows ?? VIC20_HARDWARE_PROFILE.defaultScreen.rows
  const characterHeight = options.characterHeight ?? 8
  const characterTemplate = options.characterTemplate ?? 'vic20-rom'
  const videoStandard = options.videoStandard ?? 'PAL'
  const paletteId = options.paletteId ??
    VIC20_HARDWARE_PROFILE.defaultPaletteIds[videoStandard]
  if (!VIC20_HARDWARE_PROFILE.palettes.some((palette) => palette.id === paletteId)) {
    throw new RangeError(`Unsupported VIC-20 palette ${paletteId}`)
  }
  const screenTemplate =
    options.screenTemplate ??
    (options.columns === undefined && options.rows === undefined
      ? 'welcome'
      : 'blank')
  const screenCount = options.screenCount ?? MAX_PROJECT_SCREENS
  const backgroundCharacter =
    options.backgroundCharacter ?? DEFAULT_BACKGROUND_CHARACTER
  if (
    !Number.isInteger(backgroundCharacter) ||
    backgroundCharacter < 0 ||
    backgroundCharacter >= VIC20_HARDWARE_PROFILE.character.count
  ) {
    throw new RangeError(
      `Background character must be an integer from 0 to ${VIC20_HARDWARE_PROFILE.character.count - 1}`,
    )
  }
  const keyboardCharacterBase =
    options.keyboardCharacterBase ?? DEFAULT_KEYBOARD_CHARACTER_BASE
  const maximumKeyboardCharacterBase = VIC20_HARDWARE_PROFILE.character.count - 1
  if (
    !Number.isInteger(keyboardCharacterBase) ||
    keyboardCharacterBase < 0 ||
    keyboardCharacterBase > maximumKeyboardCharacterBase
  ) {
    throw new RangeError(
      `Keyboard character base must be an integer from 0 to ${maximumKeyboardCharacterBase}`,
    )
  }
  if (
    !Number.isInteger(screenCount) ||
    screenCount < 1 ||
    screenCount > MAX_PROJECT_SCREENS
  ) {
    throw new RangeError(
      `Project screen count must be from 1 to ${MAX_PROJECT_SCREENS}`,
    )
  }
  assertSupportedScreenGeometry(columns, rows)
  const tileCharRows = options.tileCharRows ?? DEFAULT_TILE_CHAR_ROWS
  const tileCharCols = options.tileCharCols ?? DEFAULT_TILE_CHAR_COLS
  const tileMapRows = options.tileMapRows ?? DEFAULT_TILE_MAP_ROWS
  const tileMapCols = options.tileMapCols ?? DEFAULT_TILE_MAP_COLS
  assertTileGeometry(tileCharRows, tileCharCols, tileMapRows, tileMapCols)
  const initialRegister = (id: 'background' | 'border' | 'auxiliary') => {
    const definition = VIC20_HARDWARE_PROFILE.colourRegisters.find(
      (register) => register.id === id,
    )
    if (definition === undefined) {
      throw new Error(`VIC-20 profile does not define ${id}`)
    }
    return definition.initialValue
  }

  const screens = Array.from(
    { length: screenCount },
    (_, screenIndex) => createBlankScreen(
      `screen-${screenIndex}`,
      `Screen ${screenIndex + 1}`,
      columns,
      rows,
      VIC20_HARDWARE_PROFILE.character.initialForeground,
      backgroundCharacter,
    ),
  )
  const screen = screens[0]
  if (screen === undefined) {
    throw new Error('A project must contain at least one screen')
  }
  if (screenTemplate === 'welcome') {
    addWelcomeText(screen, columns, rows)
  }

  return {
    formatVersion: PROJECT_FORMAT_VERSION,
    name: options.name ?? DEFAULT_PROJECT_NAME,
    backgroundCharacter,
    keyboardCharacterBase,
    target: {
      hardware: VIC20_HARDWARE_PROFILE.id,
      videoStandard,
      paletteId,
      columns,
      rows,
      characterHeight,
    },
    registers: {
      background: initialRegister('background'),
      border: initialRegister('border'),
      auxiliary: initialRegister('auxiliary'),
      inverted: false,
    },
    characters: Array.from(
      { length: VIC20_HARDWARE_PROFILE.character.count },
      (_, index) =>
        characterTemplate === 'vic20-rom'
          ? createRomCharacter(index, characterHeight)
          : createBlankCharacter(characterHeight),
    ),
    screens,
    tileSet: createDefaultTileSet(tileCharRows, tileCharCols),
    tileMap: createDefaultTileMap(tileMapRows, tileMapCols),
  }
}
