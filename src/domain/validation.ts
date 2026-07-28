import {
  PROJECT_FORMAT_VERSION,
  VIC_CHARACTER_COUNT,
  VIC_CHARACTER_WIDTH,
  VIC_MAX_SCREENS,
  VIC_STANDARD_COLUMNS,
  VIC_STANDARD_ROWS,
  type ProjectSnapshot,
} from './types'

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

  if (project.target.profile !== 'standard') {
    issues.push({
      path: 'target.profile',
      code: 'unsupported-target-profile',
      message: 'Only the standard hardware-safe VIC-20 profile is currently supported',
    })
  }

  if (project.target.videoStandard !== 'PAL' && project.target.videoStandard !== 'NTSC') {
    issues.push({
      path: 'target.videoStandard',
      code: 'unsupported-video-standard',
      message: 'Video standard must be PAL or NTSC',
    })
  }

  addRangeIssue(issues, 'target.columns', project.target.columns, 1, VIC_STANDARD_COLUMNS)
  addRangeIssue(issues, 'target.rows', project.target.rows, 1, VIC_STANDARD_ROWS)

  if (project.target.characterHeight !== 8 && project.target.characterHeight !== 16) {
    issues.push({
      path: 'target.characterHeight',
      code: 'unsupported-character-height',
      message: 'Character height must be 8 or 16',
    })
  }

  addRangeIssue(issues, 'registers.background', project.registers.background, 0, 15)
  addRangeIssue(issues, 'registers.border', project.registers.border, 0, 7)
  addRangeIssue(issues, 'registers.auxiliary', project.registers.auxiliary, 0, 15)

  if (project.characters.length !== VIC_CHARACTER_COUNT) {
    issues.push({
      path: 'characters',
      code: 'invalid-character-count',
      message: `A project must contain ${VIC_CHARACTER_COUNT} character slots`,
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
        2 ** VIC_CHARACTER_WIDTH - 1,
      )
    })
  })

  if (project.screens.length < 1 || project.screens.length > VIC_MAX_SCREENS) {
    issues.push({
      path: 'screens',
      code: 'invalid-screen-count',
      message: `A project must contain between 1 and ${VIC_MAX_SCREENS} screens`,
    })
  }

  const screenIds = new Set<string>()
  const expectedCellCount = project.target.columns * project.target.rows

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
        VIC_CHARACTER_COUNT - 1,
      )
    })

    screen.colourRam.forEach((colour, cellIndex) => {
      addRangeIssue(issues, `${screenPath}.colourRam[${cellIndex}]`, colour, 0, 15)
    })
  })

  return { valid: issues.length === 0, issues }
}

export function assertValidProject(project: ProjectSnapshot): void {
  const result = validateProject(project)
  if (!result.valid) {
    throw new HardwareValidationError(result.issues)
  }
}
