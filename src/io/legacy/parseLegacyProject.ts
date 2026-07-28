import { createBlankScreen, createDefaultProject } from '../../domain/project'
import {
  MAX_PROJECT_SCREENS,
  DEFAULT_BACKGROUND_CHARACTER,
  type CharacterHeight,
  type ProjectState,
} from '../../domain/types'
import { assertValidProject } from '../../domain/validation'

type DataMode =
  | { readonly kind: 'characters' }
  | { readonly kind: 'screen'; readonly index: number }
  | { readonly kind: 'colour'; readonly index: number }
  | { readonly kind: 'ignored'; readonly section: string }
  | { readonly kind: 'none' }

export interface LegacyImportResult {
  readonly project: ProjectState
  readonly warnings: readonly string[]
}

export interface LegacyImportOptions {
  readonly projectName?: string
}

function parseByte(value: string, lineNumber: number): number {
  const token = value.trim()
  let radix = 10
  let digits = token

  if (token.startsWith('$')) {
    radix = 16
    digits = token.slice(1)
  } else if (token.toLowerCase().startsWith('0x')) {
    radix = 16
    digits = token.slice(2)
  } else if (token.startsWith('%')) {
    radix = 2
    digits = token.slice(1)
  }

  const validDigits =
    radix === 16
      ? /^[0-9a-f]+$/i.test(digits)
      : radix === 2
        ? /^[01]+$/.test(digits)
        : /^-?[0-9]+$/.test(digits)

  if (digits.length === 0 || !validDigits) {
    throw new Error(`Invalid byte ${JSON.stringify(token)} on line ${lineNumber}`)
  }

  const parsed = Number.parseInt(digits, radix)
  if (!Number.isInteger(parsed) || parsed < -256 || parsed > 255) {
    throw new Error(
      `Byte ${JSON.stringify(token)} on line ${lineNumber} is outside the legacy -256..255 range`,
    )
  }

  // The old editor's bitwise invert stored JavaScript's signed result
  // (-1..-256) and its decimal exporter wrote that value verbatim. On VIC
  // hardware those values are the corresponding low eight bits.
  return parsed < 0 ? parsed & 0xff : parsed
}

function extractSetting(line: string, name: string): string | undefined {
  const prefix = `;${name}=`
  return line.toLowerCase().startsWith(prefix)
    ? line.slice(prefix.length).trim()
    : undefined
}

function parseScreenSectionIndex(line: string, section: 'screen' | 'colour'): number {
  const suffix = line.slice(`;${section} data`.length).trim()
  if (suffix === '') {
    return 0
  }

  const index = Number.parseInt(suffix, 10)
  if (!Number.isInteger(index) || index < 0 || index > 4) {
    throw new Error(`Invalid ${section} screen index ${JSON.stringify(suffix)}`)
  }
  return index
}

function decodeLegacyRle(values: readonly number[], section: string): number[] {
  const decoded: number[] = []

  for (let index = 0; index < values.length; index += 1) {
    const value = values[index]
    if (value === undefined) {
      break
    }

    if (value >= 128) {
      decoded.push(value - 128)
      continue
    }

    const repeated = values[index + 1]
    if (repeated === undefined) {
      throw new Error(`Truncated RLE pair in ${section}`)
    }
    if (value < 1 || value > 127) {
      throw new Error(`Invalid RLE count ${value} in ${section}`)
    }

    decoded.push(...Array.from({ length: value }, () => repeated))
    index += 1
  }

  return decoded
}

function copyCells(
  target: number[],
  source: readonly number[],
  section: string,
): void {
  if (source.length > target.length) {
    throw new Error(
      `${section} contains ${source.length} cells but the configured screen has ${target.length}`,
    )
  }

  source.forEach((value, index) => {
    target[index] = value
  })
}

function normalizeLegacyColourCells(
  values: readonly number[],
  screenIndex: number,
  warnings: Set<string>,
): number[] {
  if (values.some((value) => value > 0x0f)) {
    warnings.add(
      `Colour screen ${screenIndex} contained values outside VIC colour RAM; only the low nibble was imported`,
    )
  }
  return values.map((value) => value & 0x0f)
}

export function parseLegacyProject(
  text: string,
  options: LegacyImportOptions = {},
): LegacyImportResult {
  let background = 1
  let border = 3
  let auxiliary = 2
  let backgroundCharacter = DEFAULT_BACKGROUND_CHARACTER
  let columns = 22
  let rows = 23
  let characterHeight: CharacterHeight = 8
  let rleEncoded = false
  let mode: DataMode = { kind: 'none' }

  const characterBytes: number[] = []
  const screenBytes = new Map<number, number[]>()
  const colourBytes = new Map<number, number[]>()
  const warnings = new Set<string>()
  const lines = text.split(/\r?\n|\r/)

  lines.forEach((rawLine, zeroBasedLineNumber) => {
    const lineNumber = zeroBasedLineNumber + 1
    const line = rawLine.trim()
    const lowerLine = line.toLowerCase()

    if (line === '') {
      return
    }

    const backgroundSetting = extractSetting(line, 'background-colour')
    const borderSetting = extractSetting(line, 'border-colour')
    const auxiliarySetting = extractSetting(line, 'aux-colour')
    const backgroundCharacterSetting = extractSetting(line, 'background-character')
    const columnSetting = extractSetting(line, 'col-count')
    const rowSetting = extractSetting(line, 'row-count')
    const heightSetting = extractSetting(line, 'char-height')

    if (backgroundSetting !== undefined) {
      background = Number.parseInt(backgroundSetting, 10)
      return
    }
    if (borderSetting !== undefined) {
      border = Number.parseInt(borderSetting, 10)
      return
    }
    if (auxiliarySetting !== undefined) {
      auxiliary = Number.parseInt(auxiliarySetting, 10)
      return
    }
    if (backgroundCharacterSetting !== undefined) {
      backgroundCharacter = Number.parseInt(backgroundCharacterSetting, 10)
      if (
        !Number.isInteger(backgroundCharacter) ||
        backgroundCharacter < 0 ||
        backgroundCharacter > 255
      ) {
        throw new Error(
          `Background character must be an integer from 0 to 255; received ${JSON.stringify(backgroundCharacterSetting)}`,
        )
      }
      return
    }
    if (columnSetting !== undefined) {
      columns = Number.parseInt(columnSetting, 10)
      return
    }
    if (rowSetting !== undefined) {
      rows = Number.parseInt(rowSetting, 10)
      return
    }
    if (heightSetting !== undefined) {
      const parsedHeight = Number.parseInt(heightSetting, 10)
      if (parsedHeight !== 8 && parsedHeight !== 16) {
        throw new Error(`Unsupported character height ${heightSetting}`)
      }
      characterHeight = parsedHeight
      return
    }
    if (lowerLine === ';rle-encoded=true') {
      rleEncoded = true
      return
    }

    if (lowerLine.startsWith(';char data')) {
      mode = { kind: 'characters' }
      return
    }
    if (lowerLine.startsWith(';screen data')) {
      mode = { kind: 'screen', index: parseScreenSectionIndex(lowerLine, 'screen') }
      return
    }
    if (lowerLine.startsWith(';colour data')) {
      mode = { kind: 'colour', index: parseScreenSectionIndex(lowerLine, 'colour') }
      return
    }
    if (
      lowerLine.startsWith(';tiles') ||
      lowerLine.startsWith(';tile layout') ||
      lowerLine.startsWith(';tile data')
    ) {
      mode = { kind: 'ignored', section: 'tile data' }
      warnings.add('Tile and tile-map data is deferred and was not imported')
      return
    }
    if (lowerLine.startsWith(';ambientchardata')) {
      mode = { kind: 'ignored', section: 'ambient character data' }
      warnings.add('Legacy ambient character preview attributes were not imported')
      return
    }

    const bytePosition = lowerLine.indexOf('.byte')
    if (bytePosition < 0) {
      return
    }

    const values = line
      .slice(bytePosition + '.byte'.length)
      .split(',')
      .map((value) => parseByte(value, lineNumber))

    switch (mode.kind) {
      case 'characters':
        characterBytes.push(...values)
        break
      case 'screen': {
        const data = screenBytes.get(mode.index) ?? []
        data.push(...values)
        screenBytes.set(mode.index, data)
        break
      }
      case 'colour': {
        const data = colourBytes.get(mode.index) ?? []
        data.push(...values)
        colourBytes.set(mode.index, data)
        break
      }
      case 'ignored':
      case 'none':
        break
    }
  })

  const project = createDefaultProject({
    name: options.projectName ?? 'Imported legacy project',
    columns,
    rows,
    characterHeight,
    characterTemplate: 'vic20-rom',
    screenTemplate: 'blank',
    backgroundCharacter,
  })
  project.registers.background = background
  project.registers.border = border
  project.registers.auxiliary = auxiliary

  const maximumCharacterBytes = project.characters.length * characterHeight
  if (characterBytes.length > maximumCharacterBytes) {
    throw new Error(
      `Character section contains ${characterBytes.length} bytes; maximum is ${maximumCharacterBytes}`,
    )
  }
  characterBytes.forEach((value, index) => {
    const characterIndex = Math.floor(index / characterHeight)
    const rowIndex = index % characterHeight
    const character = project.characters[characterIndex]
    if (character !== undefined) {
      character.rows[rowIndex] = value
    }
  })

  const importedScreens = Array.from(
    { length: MAX_PROJECT_SCREENS },
    (_, screenIndex) => createBlankScreen(
      `screen-${screenIndex}`,
      `Screen ${screenIndex + 1}`,
      columns,
      rows,
      0,
      backgroundCharacter,
    ),
  )

  importedScreens.forEach((screen, screenIndex) => {
    const encodedCharacters = screenBytes.get(screenIndex) ?? []
    const encodedColours = colourBytes.get(screenIndex) ?? []
    copyCells(
      screen.characterRam,
      rleEncoded
        ? decodeLegacyRle(encodedCharacters, `screen ${screenIndex}`)
        : encodedCharacters,
      `Screen ${screenIndex}`,
    )
    const decodedColours = rleEncoded
      ? decodeLegacyRle(encodedColours, `colour screen ${screenIndex}`)
      : encodedColours
    copyCells(
      screen.colourRam,
      normalizeLegacyColourCells(decodedColours, screenIndex, warnings),
      `Colour screen ${screenIndex}`,
    )
  })

  project.screens = importedScreens

  assertValidProject(project)
  return { project, warnings: [...warnings] }
}
