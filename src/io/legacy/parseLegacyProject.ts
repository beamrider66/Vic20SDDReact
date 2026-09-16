import {
  assertTileGeometry,
  createBlankScreen,
  createDefaultProject,
} from '../../domain/project'
import {
  MAX_PROJECT_SCREENS,
  MAX_TILE_CHAR_DIMENSION,
  MAX_TILE_COUNT,
  MAX_TILE_MAP_DIMENSION,
  DEFAULT_BACKGROUND_CHARACTER,
  DEFAULT_KEYBOARD_CHARACTER_BASE,
  type CharacterHeight,
  type ProjectState,
} from '../../domain/types'
import { assertValidProject } from '../../domain/validation'

type DataMode =
  | { readonly kind: 'characters' }
  | { readonly kind: 'screen'; readonly index: number }
  | { readonly kind: 'colour'; readonly index: number }
  | { readonly kind: 'tile-data' }
  | { readonly kind: 'tile-layout' }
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

/**
 * Parse a tile geometry setting (`;tile char-rows=`, etc.). Returns 0 when the
 * setting is absent or invalid; invalid values (non-integer or out of range)
 * are reported as warnings and mark the tile import as invalid so the caller
 * skips it instead of silently substituting a default.
 */
function parseTileSetting(
  raw: string,
  name: string,
  lineNumber: number,
  min: number,
  max: number,
  warnings: Set<string>,
  markInvalid: () => void,
): number {
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isInteger(parsed) || String(parsed) !== raw.trim() || parsed < min || parsed > max) {
    warnings.add(
      `Invalid ${name} setting ${JSON.stringify(raw)} on line ${lineNumber} (expected ${min}..${max}); tile data was not imported`,
    )
    markInvalid()
    return 0
  }
  return parsed
}

export function parseLegacyProject(
  text: string,
  options: LegacyImportOptions = {},
): LegacyImportResult {
  let background = 1
  let border = 3
  let auxiliary = 2
  let backgroundCharacter = DEFAULT_BACKGROUND_CHARACTER
  let keyboardCharacterBase = DEFAULT_KEYBOARD_CHARACTER_BASE
  let columns = 22
  let rows = 23
  let characterHeight: CharacterHeight = 8
  let rleEncoded = false
  let mode: DataMode = { kind: 'none' }

  let tileCharRows = 0
  let tileCharCols = 0
  let tileMapRows = 0
  let tileMapCols = 0
  let tileSettingsInvalid = false
  const tileDataBytes: number[] = []
  const tileLayoutBytes: number[] = []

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
    const keyboardCharacterBaseSetting = extractSetting(line, 'keyboard-character-base')
    const columnSetting = extractSetting(line, 'col-count')
    const rowSetting = extractSetting(line, 'row-count')
    const heightSetting = extractSetting(line, 'char-height')
    const tileCharRowsSetting = extractSetting(line, 'tile char-rows')
    const tileCharColsSetting = extractSetting(line, 'tile char-cols')
    const tileMapRowsSetting = extractSetting(line, 'tile rows')
    const tileMapColsSetting = extractSetting(line, 'tile cols')

    if (tileCharRowsSetting !== undefined) {
      tileCharRows = parseTileSetting(tileCharRowsSetting, 'tile char-rows', lineNumber, 1, MAX_TILE_CHAR_DIMENSION, warnings, () => {
        tileSettingsInvalid = true
      })
      return
    }
    if (tileCharColsSetting !== undefined) {
      tileCharCols = parseTileSetting(tileCharColsSetting, 'tile char-cols', lineNumber, 1, MAX_TILE_CHAR_DIMENSION, warnings, () => {
        tileSettingsInvalid = true
      })
      return
    }
    if (tileMapRowsSetting !== undefined) {
      tileMapRows = parseTileSetting(tileMapRowsSetting, 'tile rows', lineNumber, 1, MAX_TILE_MAP_DIMENSION, warnings, () => {
        tileSettingsInvalid = true
      })
      return
    }
    if (tileMapColsSetting !== undefined) {
      tileMapCols = parseTileSetting(tileMapColsSetting, 'tile cols', lineNumber, 1, MAX_TILE_MAP_DIMENSION, warnings, () => {
        tileSettingsInvalid = true
      })
      return
    }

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
    if (keyboardCharacterBaseSetting !== undefined) {
      keyboardCharacterBase = Number.parseInt(keyboardCharacterBaseSetting, 10)
      const maximum = 255
      if (
        !Number.isInteger(keyboardCharacterBase) ||
        keyboardCharacterBase < 0 ||
        keyboardCharacterBase > maximum
      ) {
        throw new Error(
          `Keyboard character base must be an integer from 0 to ${maximum}; received ${JSON.stringify(keyboardCharacterBaseSetting)}`,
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
      lowerLine.startsWith(';tile data')
    ) {
      mode = { kind: 'tile-data' }
      return
    }
    if (lowerLine.startsWith(';tile layout')) {
      mode = { kind: 'tile-layout' }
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
      case 'tile-data':
        tileDataBytes.push(...values)
        break
      case 'tile-layout':
        tileLayoutBytes.push(...values)
        break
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
    keyboardCharacterBase,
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

  if (tileDataBytes.length > 0 || tileLayoutBytes.length > 0) {
    // Missing settings fall back to the original editor's defaults; invalid
    // settings already produced a warning and must abort the tile import.
    const charRows = tileCharRows > 0 ? tileCharRows : 2
    const charCols = tileCharCols > 0 ? tileCharCols : 2
    const mapRows = tileMapRows > 0 ? tileMapRows : 1
    const mapCols = tileMapCols > 0 ? tileMapCols : 1

    let geometryValid = !tileSettingsInvalid
    if (geometryValid) {
      try {
        assertTileGeometry(charRows, charCols, mapRows, mapCols)
      } catch (error) {
        geometryValid = false
        warnings.add(
          `Tile geometry ${charRows}×${charCols} chars, ${mapRows}×${mapCols} map is out of range; tile data was not imported`,
        )
      }
    }

    if (!geometryValid) {
      // Both sections are skipped: importing only one half would leave the
      // project in an inconsistent state and fail final validation.
      warnings.add('Tile data and layout were not imported')
    } else {
      const cellsPerTile = charRows * charCols
      const tileCount = Math.floor(tileDataBytes.length / cellsPerTile)
      if (tileDataBytes.length % cellsPerTile !== 0) {
        warnings.add(
          `Tile data has ${tileDataBytes.length} bytes, which is not a multiple of the ${cellsPerTile} bytes per tile; the incomplete trailing tile was ignored`,
        )
      }
      if (tileCount > 0 && tileCount <= MAX_TILE_COUNT) {
        const tiles = Array.from({ length: tileCount }, (_, tileIndex) => {
          const charCells = Array.from(
            { length: cellsPerTile },
            (_, cellIndex) =>
              tileDataBytes[tileIndex * cellsPerTile + cellIndex] ?? 0,
          )
          return { charCells }
        })
        project.tileSet = { charRows, charCols, tiles }
      } else if (tileCount === 0 && tileDataBytes.length > 0) {
        warnings.add(
          `Tile data has ${tileDataBytes.length} bytes but contains no complete ${cellsPerTile}-byte tile; tile data was not imported`,
        )
      } else if (tileDataBytes.length > 0) {
        warnings.add(
          `Tile data implies ${tileCount} tiles, which exceeds the ${MAX_TILE_COUNT} limit; tile data was not imported`,
        )
      }

      const expectedLayoutCells = mapRows * mapCols
      if (tileLayoutBytes.length > expectedLayoutCells) {
        warnings.add(
          `Tile layout has ${tileLayoutBytes.length} cells but the map needs ${expectedLayoutCells}; the extra cells were ignored`,
        )
      }
      if (tileLayoutBytes.length >= expectedLayoutCells) {
        project.tileMap = {
          rows: mapRows,
          cols: mapCols,
          cells: tileLayoutBytes.slice(0, expectedLayoutCells),
        }
      } else if (tileLayoutBytes.length > 0) {
        warnings.add(
          `Tile layout has ${tileLayoutBytes.length} cells but the map needs ${expectedLayoutCells}; tile layout was not imported`,
        )
      }
    }
  }

  assertValidProject(project)
  return { project, warnings: [...warnings] }
}
