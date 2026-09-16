import {
  PROJECT_FORMAT_VERSION,
  MAX_LOGICAL_SCREEN_CELLS,
  MAX_PROJECT_SCREENS,
  MAX_TILE_CHAR_DIMENSION,
  MAX_TILE_COUNT,
  MAX_TILE_MAP_DIMENSION,
  type ProjectSnapshot,
} from './types'
import { findHardwareProfile } from '../hardware'

export interface ValidationIssue {
  readonly path: string
  readonly code: string
  readonly message: string
}

export interface ValidationResult {
  readonly valid: boolean
  readonly issues: readonly ValidationIssue[]
}

export class HardwareValidationError extends Error {
  readonly issues: readonly ValidationIssue[]

  constructor(issues: readonly ValidationIssue[]) {
    super(issues.map((issue) => `${issue.path}: ${issue.message}`).join('\n'))
    this.name = 'HardwareValidationError'
    this.issues = issues
  }
}

function addRangeIssue(
  issues: ValidationIssue[],
  path: string,
  value: number,
  minimum: number,
  maximum: number,
): void {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    issues.push({
      path,
      code: 'out-of-range',
      message: `Expected an integer from ${minimum} to ${maximum}; received ${String(value)}`,
    })
  }
}

export function validateProject(project: ProjectSnapshot): ValidationResult {
  const issues: ValidationIssue[] = []

  if (project.formatVersion !== PROJECT_FORMAT_VERSION) {
    issues.push({
      path: 'formatVersion',
      code: 'unsupported-format',
      message: `Expected format version ${PROJECT_FORMAT_VERSION}`,
    })
  }

  const hardware = findHardwareProfile(String(project.target.hardware))
  if (hardware === undefined) {
    issues.push({
      path: 'target.hardware',
      code: 'unsupported-target-profile',
      message: `Unsupported hardware profile ${String(project.target.hardware)}`,
    })
  }

  if (project.target.videoStandard !== 'PAL' && project.target.videoStandard !== 'NTSC') {
    issues.push({
      path: 'target.videoStandard',
      code: 'unsupported-video-standard',
      message: 'Video standard must be PAL or NTSC',
    })
  }

  if (
    hardware !== undefined &&
    !hardware.palettes.some((palette) => palette.id === project.target.paletteId)
  ) {
    issues.push({
      path: 'target.paletteId',
      code: 'unsupported-palette',
      message: `Palette ${String(project.target.paletteId)} is not available for ${hardware.displayName}`,
    })
  }

  addRangeIssue(issues, 'target.columns', project.target.columns, 1, Number.MAX_SAFE_INTEGER)
  addRangeIssue(issues, 'target.rows', project.target.rows, 1, Number.MAX_SAFE_INTEGER)
  const logicalCellCount = project.target.columns * project.target.rows
  if (
    !Number.isSafeInteger(logicalCellCount) ||
    logicalCellCount > MAX_LOGICAL_SCREEN_CELLS
  ) {
    issues.push({
      path: 'target',
      code: 'logical-screen-too-large',
      message: `Logical screen may contain at most ${MAX_LOGICAL_SCREEN_CELLS} cells`,
    })
  }

  if (
    hardware !== undefined &&
    !hardware.character.supportedHeights.includes(project.target.characterHeight)
  ) {
    issues.push({
      path: 'target.characterHeight',
      code: 'unsupported-character-height',
      message: 'Character height must be 8 or 16',
    })
  }

  hardware?.colourRegisters.forEach((register) => {
    addRangeIssue(
      issues,
      `registers.${register.id}`,
      project.registers[register.id],
      register.range.minimum,
      register.range.maximum,
    )
  })

  const expectedCharacterCount = hardware?.character.count ?? 256
  addRangeIssue(
    issues,
    'backgroundCharacter',
    project.backgroundCharacter,
    0,
    expectedCharacterCount - 1,
  )
  addRangeIssue(
    issues,
    'keyboardCharacterBase',
    project.keyboardCharacterBase,
    0,
    expectedCharacterCount - 1,
  )
  if (project.characters.length !== expectedCharacterCount) {
    issues.push({
      path: 'characters',
      code: 'invalid-character-count',
      message: `A project must contain ${expectedCharacterCount} character slots`,
    })
  }

  project.characters.forEach((character, characterIndex) => {
    if (character.rows.length !== project.target.characterHeight) {
      issues.push({
        path: `characters[${characterIndex}].rows`,
        code: 'invalid-character-row-count',
        message: `Expected ${project.target.characterHeight} rows`,
      })
    }

    character.rows.forEach((row, rowIndex) => {
      addRangeIssue(
        issues,
        `characters[${characterIndex}].rows[${rowIndex}]`,
        row,
        0,
        2 ** (hardware?.character.width ?? 8) - 1,
      )
    })
  })

  if (project.screens.length < 1 || project.screens.length > MAX_PROJECT_SCREENS) {
    issues.push({
      path: 'screens',
      code: 'invalid-screen-count',
      message: `A project must contain between 1 and ${MAX_PROJECT_SCREENS} screens`,
    })
  }

  const screenIds = new Set<string>()
  const expectedCellCount = logicalCellCount

  project.screens.forEach((screen, screenIndex) => {
    const screenPath = `screens[${screenIndex}]`

    if (screenIds.has(screen.id)) {
      issues.push({
        path: `${screenPath}.id`,
        code: 'duplicate-screen-id',
        message: `Screen id ${screen.id} is not unique`,
      })
    }
    screenIds.add(screen.id)

    if (screen.characterRam.length !== expectedCellCount) {
      issues.push({
        path: `${screenPath}.characterRam`,
        code: 'invalid-screen-size',
        message: `Expected ${expectedCellCount} character cells`,
      })
    }

    if (screen.colourRam.length !== expectedCellCount) {
      issues.push({
        path: `${screenPath}.colourRam`,
        code: 'invalid-colour-ram-size',
        message: `Expected ${expectedCellCount} colour cells`,
      })
    }

    screen.characterRam.forEach((character, cellIndex) => {
      addRangeIssue(
        issues,
        `${screenPath}.characterRam[${cellIndex}]`,
        character,
        0,
        expectedCharacterCount - 1,
      )
    })

    screen.colourRam.forEach((colour, cellIndex) => {
      addRangeIssue(
        issues,
        `${screenPath}.colourRam[${cellIndex}]`,
        colour,
        hardware?.colourCell.valueRange.minimum ?? 0,
        hardware?.colourCell.valueRange.maximum ?? 15,
      )
    })
  })

  const tileSet = project.tileSet
  addRangeIssue(issues, 'tileSet.charRows', tileSet.charRows, 1, MAX_TILE_CHAR_DIMENSION)
  addRangeIssue(issues, 'tileSet.charCols', tileSet.charCols, 1, MAX_TILE_CHAR_DIMENSION)
  if (tileSet.tiles.length < 1 || tileSet.tiles.length > MAX_TILE_COUNT) {
    issues.push({
      path: 'tileSet.tiles',
      code: 'invalid-tile-count',
      message: `A tile set must contain between 1 and ${MAX_TILE_COUNT} tiles`,
    })
  }
  const expectedTileCellCount = tileSet.charRows * tileSet.charCols
  tileSet.tiles.forEach((tile, tileIndex) => {
    const tilePath = `tileSet.tiles[${tileIndex}]`
    if (tile.charCells.length !== expectedTileCellCount) {
      issues.push({
        path: `${tilePath}.charCells`,
        code: 'invalid-tile-size',
        message: `Expected ${expectedTileCellCount} character cells`,
      })
    }
    tile.charCells.forEach((character, cellIndex) => {
      addRangeIssue(
        issues,
        `${tilePath}.charCells[${cellIndex}]`,
        character,
        0,
        expectedCharacterCount - 1,
      )
    })
  })

  const tileMap = project.tileMap
  addRangeIssue(issues, 'tileMap.rows', tileMap.rows, 1, MAX_TILE_MAP_DIMENSION)
  addRangeIssue(issues, 'tileMap.cols', tileMap.cols, 1, MAX_TILE_MAP_DIMENSION)
  const expectedTileMapCellCount = tileMap.rows * tileMap.cols
  if (tileMap.cells.length !== expectedTileMapCellCount) {
    issues.push({
      path: 'tileMap.cells',
      code: 'invalid-tilemap-size',
      message: `Expected ${expectedTileMapCellCount} tile cells`,
    })
  }
  const maxTileIndex = tileSet.tiles.length - 1
  tileMap.cells.forEach((tileIndex, cellIndex) => {
    addRangeIssue(
      issues,
      `tileMap.cells[${cellIndex}]`,
      tileIndex,
      0,
      maxTileIndex,
    )
  })

  return { valid: issues.length === 0, issues }
}

export function assertValidProject(project: ProjectSnapshot): void {
  const result = validateProject(project)
  if (!result.valid) {
    throw new HardwareValidationError(result.issues)
  }
}
