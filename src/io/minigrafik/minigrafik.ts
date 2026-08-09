import { createDefaultProject } from '../../domain/project'
import type { ProjectSnapshot, ProjectState, VicScreen } from '../../domain/types'

export const MINIGRAFIK_COLUMNS = 20
export const MINIGRAFIK_ROWS = 12
export const MINIGRAFIK_CHARACTER_HEIGHT = 16
export const MINIGRAFIK_BASE_CHARACTER = 16
export const MINIGRAFIK_FILE_SIZE = 4097

const BITMAP_OFFSET = 17
const BITMAP_SIZE = 3840
const COLOUR_RAM_OFFSET = BITMAP_OFFSET + BITMAP_SIZE
const DISPLAY_CODE_OFFSET = COLOUR_RAM_OFFSET + 120

const FILE_HEADER = [
  0xf1, 0x10, 0x0c, 0x12, 0xd8, 0x07, 0x9e, 0x20, 0x38, 0x35,
  0x38, 0x34, 0x00, 0x00, 0x00,
] as const

const DISPLAY_CODE = [
  0x18, 0xa9, 0x10, 0xa8, 0x99, 0xf0, 0x0f, 0x69, 0x0c, 0x90,
  0x02, 0xe9, 0xef, 0xc8, 0xd0, 0xf4, 0xa0, 0x05, 0x18, 0xb9,
  0xe4, 0xed, 0x79, 0xfa, 0x21, 0x99, 0x00, 0x90, 0x88, 0x10,
  0xf3, 0xad, 0x0e, 0x90, 0x29, 0x0f, 0x0d, 0x0e, 0x12, 0x8d,
  0x0e, 0x90, 0xad, 0x0f, 0x12, 0x8d, 0x0f, 0x90, 0xa9, 0x10,
  0x85, 0xfb, 0xa9, 0x12, 0x85, 0xfc, 0xa9, 0x00, 0x85, 0xfd,
  0xa9, 0x11, 0x85, 0xfe, 0xa2, 0x0f, 0xa0, 0x00, 0xb1, 0xfb,
  0x91, 0xfd, 0xc8, 0xd0, 0xf9, 0xe6, 0xfc, 0xe6, 0xfe, 0xca,
  0xd0, 0xf2, 0xa2, 0x00, 0xa0, 0x00, 0xbd, 0x10, 0x21, 0xe8,
  0x99, 0x00, 0x94, 0xc8, 0x4a, 0x4a, 0x4a, 0x4a, 0x99, 0x00,
  0x94, 0xc8, 0xc0, 0xf0, 0xd0, 0xec, 0x20, 0xe4, 0xff, 0xf0,
  0xfb, 0x4c, 0x32, 0xfd, 0x02, 0xfe, 0xfe, 0xeb, 0x00, 0x0c,
] as const

function requireMatchingBytes(
  input: Uint8Array,
  expected: readonly number[],
  offset: number,
  label: string,
): void {
  if (expected.some((value, index) => input[offset + index] !== value)) {
    throw new Error(`Invalid MINIGRAFIK file: ${label} mismatch.`)
  }
}

export function isMinigrafikGeometry(project: ProjectSnapshot): boolean {
  return project.target.columns === MINIGRAFIK_COLUMNS &&
    project.target.rows === MINIGRAFIK_ROWS &&
    project.target.characterHeight === MINIGRAFIK_CHARACTER_HEIGHT
}

export function createMinigrafikProject(project: ProjectSnapshot): ProjectState {
  const next = structuredClone(project) as ProjectState
  next.target.columns = MINIGRAFIK_COLUMNS
  next.target.rows = MINIGRAFIK_ROWS
  next.target.characterHeight = MINIGRAFIK_CHARACTER_HEIGHT

  next.characters.forEach((character, index) => {
    character.rows = index >= MINIGRAFIK_BASE_CHARACTER
      ? Array.from({ length: MINIGRAFIK_CHARACTER_HEIGHT }, () => 0)
      : Array.from(
          { length: MINIGRAFIK_CHARACTER_HEIGHT },
          (_, row) => character.rows[row] ?? 0,
        )
  })

  next.screens = next.screens.map((screen, screenIndex): VicScreen => {
    const characterRam = Array.from(
      { length: MINIGRAFIK_COLUMNS * MINIGRAFIK_ROWS },
      (_, index) => screenIndex === 0
        ? MINIGRAFIK_BASE_CHARACTER +
          (index % MINIGRAFIK_COLUMNS) * MINIGRAFIK_ROWS +
          Math.floor(index / MINIGRAFIK_COLUMNS)
        : next.backgroundCharacter,
    )
    return {
      ...screen,
      characterRam,
      colourRam: Array.from({ length: characterRam.length }, () => 0),
    }
  })
  return next
}

export function serializeMinigrafikProject(
  project: ProjectSnapshot,
  screenIndex = 0,
): Uint8Array {
  if (!isMinigrafikGeometry(project)) {
    throw new Error('MINIGRAFIK export requires a 20 × 12 screen with 8 × 16 characters.')
  }
  const screen = project.screens[screenIndex]
  if (screen === undefined) {
    throw new Error(`MINIGRAFIK screen ${screenIndex + 1} does not exist.`)
  }

  const output = new Uint8Array(MINIGRAFIK_FILE_SIZE)
  output.set(FILE_HEADER, 0)
  output[15] = (project.registers.auxiliary & 0x0f) << 4
  output[16] = ((project.registers.background & 0x0f) << 4) |
    (project.registers.border & 0x07) | 0x08

  let bitmapIndex = BITMAP_OFFSET
  for (let column = 0; column < MINIGRAFIK_COLUMNS; column += 1) {
    for (let row = 0; row < MINIGRAFIK_ROWS; row += 1) {
      const characterIndex = screen.characterRam[row * MINIGRAFIK_COLUMNS + column] ?? 0
      const character = project.characters[characterIndex]
      for (let characterRow = 0; characterRow < MINIGRAFIK_CHARACTER_HEIGHT; characterRow += 1) {
        output[bitmapIndex] = character?.rows[characterRow] ?? 0
        bitmapIndex += 1
      }
    }
  }
  if (bitmapIndex !== BITMAP_OFFSET + BITMAP_SIZE) {
    throw new Error('MINIGRAFIK bitmap size is invalid.')
  }

  for (let index = 0; index < MINIGRAFIK_COLUMNS * MINIGRAFIK_ROWS; index += 2) {
    const lower = screen.colourRam[index] ?? 0
    const upper = screen.colourRam[index + 1] ?? 0
    output[COLOUR_RAM_OFFSET + index / 2] =
      ((upper & 0x0f) << 4) | (lower & 0x0f)
  }
  output.set(DISPLAY_CODE, DISPLAY_CODE_OFFSET)
  return output
}

export function parseMinigrafikProject(
  input: ArrayBuffer | Uint8Array,
  projectName = 'Imported MINIGRAFIK drawing',
): ProjectState {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.byteLength !== MINIGRAFIK_FILE_SIZE) {
    throw new Error(
      `Invalid MINIGRAFIK file: expected ${MINIGRAFIK_FILE_SIZE} bytes, received ${bytes.byteLength}.`,
    )
  }
  requireMatchingBytes(bytes, FILE_HEADER, 0, 'header')
  requireMatchingBytes(bytes, DISPLAY_CODE, DISPLAY_CODE_OFFSET, 'display routine')
  if ((bytes[15]! & 0x0f) !== 0) {
    throw new Error('Invalid MINIGRAFIK file: VIC audio volume must be zero.')
  }

  const project = createDefaultProject({
    name: projectName,
    columns: MINIGRAFIK_COLUMNS,
    rows: MINIGRAFIK_ROWS,
    characterHeight: MINIGRAFIK_CHARACTER_HEIGHT,
    screenTemplate: 'blank',
  })
  project.registers.auxiliary = bytes[15]! >> 4
  project.registers.background = bytes[16]! >> 4
  project.registers.border = bytes[16]! & 0x07
  project.registers.inverted = (bytes[16]! & 0x08) === 0

  const screen = project.screens[0]!
  let bitmapIndex = BITMAP_OFFSET
  for (let column = 0; column < MINIGRAFIK_COLUMNS; column += 1) {
    for (let row = 0; row < MINIGRAFIK_ROWS; row += 1) {
      const characterIndex = MINIGRAFIK_BASE_CHARACTER +
        column * MINIGRAFIK_ROWS + row
      screen.characterRam[row * MINIGRAFIK_COLUMNS + column] = characterIndex
      project.characters[characterIndex]!.rows = Array.from(
        bytes.slice(bitmapIndex, bitmapIndex + MINIGRAFIK_CHARACTER_HEIGHT),
      )
      bitmapIndex += MINIGRAFIK_CHARACTER_HEIGHT
    }
  }

  for (let index = 0; index < MINIGRAFIK_COLUMNS * MINIGRAFIK_ROWS; index += 2) {
    const packed = bytes[COLOUR_RAM_OFFSET + index / 2]!
    screen.colourRam[index] = packed & 0x0f
    screen.colourRam[index + 1] = packed >> 4
  }
  return project
}
