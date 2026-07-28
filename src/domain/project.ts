import {
  PROJECT_FORMAT_VERSION,
  VIC_CHARACTER_COUNT,
  VIC_STANDARD_COLUMNS,
  VIC_STANDARD_ROWS,
  type CharacterBitmap,
  type CharacterHeight,
  type ProjectState,
  type VicScreen,
  type VideoStandard,
} from './types'

export interface CreateProjectOptions {
  readonly name?: string
  readonly videoStandard?: VideoStandard
  readonly columns?: number
  readonly rows?: number
  readonly characterHeight?: CharacterHeight
}

export function createBlankCharacter(height: CharacterHeight): CharacterBitmap {
  return { rows: Array.from({ length: height }, () => 0) }
}

export function createBlankScreen(
  id: string,
  name: string,
  columns: number,
  rows: number,
): VicScreen {
  const cellCount = columns * rows

  return {
    id,
    name,
    characterRam: Array.from({ length: cellCount }, () => 32),
    colourRam: Array.from({ length: cellCount }, () => 1),
  }
}

export function createDefaultProject(
  options: CreateProjectOptions = {},
): ProjectState {
  const columns = options.columns ?? VIC_STANDARD_COLUMNS
  const rows = options.rows ?? VIC_STANDARD_ROWS
  const characterHeight = options.characterHeight ?? 8

  return {
    formatVersion: PROJECT_FORMAT_VERSION,
    name: options.name ?? 'Untitled VIC-20 project',
    target: {
      profile: 'standard',
      videoStandard: options.videoStandard ?? 'PAL',
      columns,
      rows,
      characterHeight,
    },
    registers: {
      background: 1,
      border: 3,
      auxiliary: 2,
      inverted: false,
    },
    characters: Array.from({ length: VIC_CHARACTER_COUNT }, () =>
      createBlankCharacter(characterHeight),
    ),
    screens: [createBlankScreen('screen-0', 'Screen 1', columns, rows)],
  }
}

