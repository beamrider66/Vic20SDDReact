import { z } from 'zod'
import type { ProjectSnapshot, ProjectState } from '../../domain/types'
import {
  DEFAULT_BACKGROUND_CHARACTER,
  DEFAULT_KEYBOARD_CHARACTER_BASE,
} from '../../domain/types'
import {
  createDefaultTileMap,
  createDefaultTileSet,
} from '../../domain/project'
import { assertValidProject } from '../../domain/validation'

export const NATIVE_PROJECT_FILE_TYPE = 'vic20-sdd-project' as const
export const NATIVE_PROJECT_SCHEMA_VERSION = 6 as const

const integerByte = z.number().int().min(0).max(255)

const projectSchema = z.object({
  formatVersion: z.literal(1),
  name: z.string().trim().min(1),
  backgroundCharacter: integerByte,
  keyboardCharacterBase: integerByte,
  target: z.object({
    hardware: z.literal('vic20'),
    videoStandard: z.enum(['PAL', 'NTSC']),
    paletteId: z.string().trim().min(1),
    columns: z.number().int(),
    rows: z.number().int(),
    characterHeight: z.union([z.literal(8), z.literal(16)]),
  }),
  registers: z.object({
    background: z.number().int(),
    border: z.number().int(),
    auxiliary: z.number().int(),
    inverted: z.boolean(),
  }),
  characters: z.array(
    z.object({
      rows: z.array(integerByte),
    }),
  ),
  screens: z.array(
    z.object({
      id: z.string().trim().min(1),
      name: z.string().trim().min(1),
      characterRam: z.array(integerByte),
      colourRam: z.array(integerByte),
    }),
  ),
  tileSet: z.object({
    charRows: z.number().int(),
    charCols: z.number().int(),
    tiles: z.array(
      z.object({
        charCells: z.array(integerByte),
      }),
    ),
  }),
  tileMap: z.object({
    rows: z.number().int(),
    cols: z.number().int(),
    cells: z.array(integerByte),
  }),
})

const currentEnvelopeSchema = z.object({
  fileType: z.literal(NATIVE_PROJECT_FILE_TYPE),
  schemaVersion: z.literal(NATIVE_PROJECT_SCHEMA_VERSION),
  project: projectSchema,
})

export interface NativeProjectEnvelope {
  readonly fileType: typeof NATIVE_PROJECT_FILE_TYPE
  readonly schemaVersion: typeof NATIVE_PROJECT_SCHEMA_VERSION
  readonly project: ProjectState
}

export class ProjectFileError extends Error {
  readonly cause: unknown

  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = 'ProjectFileError'
    this.cause = cause
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function migrateProjectEnvelope(value: unknown): unknown {
  if (!isRecord(value)) {
    throw new ProjectFileError('Native project file must contain a JSON object')
  }

  let migrated = value

  if (migrated.schemaVersion === 0) {
    // Schema 0 was the pre-release envelope used by early migration builds.
    // Its project payload already used ProjectState v1; it lacked fileType.
    migrated = {
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 1,
      project: migrated.project,
    }
  }

  if (migrated.schemaVersion === 1) {
    if (!isRecord(migrated.project) || !isRecord(migrated.project.target)) {
      throw new ProjectFileError('Schema 1 project target is missing')
    }
    const { profile: _legacyProfile, ...legacyTarget } = migrated.project.target
    migrated = {
      ...migrated,
      fileType: NATIVE_PROJECT_FILE_TYPE,
      schemaVersion: 2,
      project: {
        ...migrated.project,
        target: {
          ...legacyTarget,
          hardware: 'vic20',
        },
      },
    }
  }

  if (migrated.schemaVersion === 2) {
    if (!isRecord(migrated.project) || !isRecord(migrated.project.target)) {
      throw new ProjectFileError('Schema 2 project target is missing')
    }
    const legacyTarget = migrated.project.target
    migrated = {
      ...migrated,
      schemaVersion: 3,
      project: {
        ...migrated.project,
        target: {
          ...legacyTarget,
          paletteId: typeof legacyTarget.paletteId === 'string'
            ? legacyTarget.paletteId
            : legacyTarget.videoStandard === 'NTSC'
              ? 'mike-ntsc'
              : 'mike-pal',
        },
      },
    }
  }

  if (migrated.schemaVersion === 3) {
    if (!isRecord(migrated.project)) {
      throw new ProjectFileError('Schema 3 project payload is missing')
    }
    migrated = {
      ...migrated,
      schemaVersion: 4,
      project: {
        ...migrated.project,
        backgroundCharacter:
          typeof migrated.project.backgroundCharacter === 'number'
            ? migrated.project.backgroundCharacter
            : DEFAULT_BACKGROUND_CHARACTER,
      },
    }
  }

  if (migrated.schemaVersion === 4) {
    if (!isRecord(migrated.project)) {
      throw new ProjectFileError('Schema 4 project payload is missing')
    }
    const legacyProject = migrated.project
    migrated = {
      ...migrated,
      schemaVersion: NATIVE_PROJECT_SCHEMA_VERSION,
      project: {
        ...legacyProject,
        tileSet: isRecord(legacyProject.tileSet)
          ? legacyProject.tileSet
          : createDefaultTileSet(),
        tileMap: isRecord(legacyProject.tileMap)
          ? legacyProject.tileMap
          : createDefaultTileMap(),
      },
    }
  }

  if (migrated.schemaVersion === 5) {
    if (!isRecord(migrated.project)) {
      throw new ProjectFileError('Schema 5 project payload is missing')
    }
    migrated = {
      ...migrated,
      schemaVersion: NATIVE_PROJECT_SCHEMA_VERSION,
      project: {
        ...migrated.project,
        keyboardCharacterBase:
          typeof migrated.project.keyboardCharacterBase === 'number'
            ? migrated.project.keyboardCharacterBase
            : DEFAULT_KEYBOARD_CHARACTER_BASE,
      },
    }
  }

  if (migrated.schemaVersion !== NATIVE_PROJECT_SCHEMA_VERSION) {
    throw new ProjectFileError(
      `Unsupported native project schema version ${String(migrated.schemaVersion)}`,
    )
  }

  return migrated
}

export function parseProjectFile(text: string): ProjectState {
  let decoded: unknown
  try {
    decoded = JSON.parse(text) as unknown
  } catch (error) {
    throw new ProjectFileError('Native project file is not valid JSON', error)
  }

  try {
    const migrated = migrateProjectEnvelope(decoded)
    const envelope = currentEnvelopeSchema.parse(migrated)
    assertValidProject(envelope.project)
    return envelope.project
  } catch (error) {
    if (error instanceof ProjectFileError) {
      throw error
    }
    throw new ProjectFileError('Native project file failed schema validation', error)
  }
}

export function serializeProjectFile(project: ProjectSnapshot): string {
  assertValidProject(project)
  const envelope: NativeProjectEnvelope = {
    fileType: NATIVE_PROJECT_FILE_TYPE,
    schemaVersion: NATIVE_PROJECT_SCHEMA_VERSION,
    project: structuredClone(project) as ProjectState,
  }
  return `${JSON.stringify(envelope, null, 2)}\n`
}
