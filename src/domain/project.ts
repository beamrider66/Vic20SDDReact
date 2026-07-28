import {
  PROJECT_FORMAT_VERSION,
  MAX_PROJECT_SCREENS,
  MAX_LOGICAL_SCREEN_CELLS,
  type CharacterBitmap,
  type CharacterHeight,
  type ProjectState,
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
): VicScreen {
  assertSupportedScreenGeometry(columns, rows)
  const cellCount = columns * rows

  return {
    id,
    name,
    characterRam: Array.from({ length: cellCount }, () => 32),
    colourRam: Array.from({ length: cellCount }, () => characterColour),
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
  const lines = ['VIC20 SDD REACT', 'SELECT A CHARACTER', 'THEN DRAW ON SCREEN']
  const firstRow = Math.max(0, Math.floor((rows - lines.length) / 2))

  lines.forEach((line, lineIndex) => {
    const row = firstRow + lineIndex
    if (row >= rows) {
      return
    }
    const visibleText = line.slice(0, columns)
    const firstColumn = Math.max(0, Math.floor((columns - visibleText.length) / 2))
    Array.from(visibleText).forEach((character, characterIndex) => {
      const cellIndex = row * columns + firstColumn + characterIndex
      screen.characterRam[cellIndex] = vic20ScreenCodeForText(character)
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
  }
}
