import type { Draft } from 'immer'
import { decodeColourCell, encodeColourCell, pixelSourceValue } from './colour'
import { createBlankCharacter, createBlankScreen } from './project'
import {
  VIC_CHARACTER_COUNT,
  VIC_MAX_SCREENS,
  VIC_STANDARD_COLUMNS,
  VIC_STANDARD_ROWS,
  type CharacterHeight,
  type CharacterMode,
  type GlobalColourRegister,
  type PixelColourSource,
  type ProjectState,
} from './types'

export type ProjectCommand =
  | RenameProjectCommand
  | SetGlobalColourCommand
  | SetScreenCellCommand
  | PaintCharacterPixelCommand
  | ResizeProjectScreensCommand
  | SetCharacterHeightCommand
  | AddScreenCommand
  | RemoveScreenCommand
  | ReplaceProjectCommand
  | BatchProjectCommand

export interface RenameProjectCommand {
  readonly type: 'project/rename'
  readonly name: string
}

export interface SetGlobalColourCommand {
  readonly type: 'register/set-colour'
  readonly register: GlobalColourRegister
  readonly value: number
}

export interface SetScreenCellCommand {
  readonly type: 'screen/set-cell'
  readonly screenId: string
  readonly cellIndex: number
  readonly character?: number
  readonly characterColour?: number
  readonly multicolour?: boolean
}

export interface PaintCharacterPixelCommand {
  readonly type: 'character/paint-pixel'
  readonly characterIndex: number
  readonly row: number
  readonly column: number
  readonly mode: CharacterMode
  readonly source: PixelColourSource
}

export interface ResizeProjectScreensCommand {
  readonly type: 'screen/resize-all'
  readonly columns: number
  readonly rows: number
}

export interface SetCharacterHeightCommand {
  readonly type: 'character/set-height'
  readonly height: CharacterHeight
}

export interface AddScreenCommand {
  readonly type: 'screen/add'
  readonly id: string
  readonly name: string
}

export interface RemoveScreenCommand {
  readonly type: 'screen/remove'
  readonly screenId: string
}

export interface ReplaceProjectCommand {
  readonly type: 'project/replace'
  readonly project: ProjectState
}

export interface BatchProjectCommand {
  readonly type: 'project/batch'
  readonly commands: readonly ProjectCommand[]
}

export class InvalidProjectCommandError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidProjectCommandError'
  }
}

function requireIntegerRange(
  value: number,
  minimum: number,
  maximum: number,
  label: string,
): void {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new InvalidProjectCommandError(
      `${label} must be an integer from ${minimum} to ${maximum}`,
    )
  }
}

function findScreen(draft: Draft<ProjectState>, screenId: string) {
  const screen = draft.screens.find((candidate) => candidate.id === screenId)
  if (screen === undefined) {
    throw new InvalidProjectCommandError(`Screen ${screenId} does not exist`)
  }
  return screen
}

function resizeArray(
  source: readonly number[],
  oldColumns: number,
  oldRows: number,
  newColumns: number,
  newRows: number,
  fill: number,
): number[] {
  const target = Array.from({ length: newColumns * newRows }, () => fill)
  const copiedRows = Math.min(oldRows, newRows)
  const copiedColumns = Math.min(oldColumns, newColumns)

  for (let row = 0; row < copiedRows; row += 1) {
    for (let column = 0; column < copiedColumns; column += 1) {
      const sourceValue = source[row * oldColumns + column]
      if (sourceValue !== undefined) {
        target[row * newColumns + column] = sourceValue
      }
    }
  }

  return target
}

export function mutateProject(
  draft: Draft<ProjectState>,
  command: ProjectCommand,
): ProjectState | void {
  switch (command.type) {
    case 'project/rename':
      if (command.name.trim().length === 0) {
        throw new InvalidProjectCommandError('Project name cannot be empty')
      }
      draft.name = command.name.trim()
      return

    case 'register/set-colour': {
      const maximum = command.register === 'border' ? 7 : 15
      requireIntegerRange(command.value, 0, maximum, `${command.register} colour`)
      draft.registers[command.register] = command.value
      return
    }

    case 'screen/set-cell': {
      const screen = findScreen(draft, command.screenId)
      requireIntegerRange(command.cellIndex, 0, screen.characterRam.length - 1, 'Cell index')

      if (command.character !== undefined) {
        requireIntegerRange(
          command.character,
          0,
          VIC_CHARACTER_COUNT - 1,
          'Character index',
        )
        screen.characterRam[command.cellIndex] = command.character
      }

      if (command.characterColour !== undefined || command.multicolour !== undefined) {
        const existing = decodeColourCell(screen.colourRam[command.cellIndex] ?? 0)
        screen.colourRam[command.cellIndex] = encodeColourCell(
          command.characterColour ?? existing.characterColour,
          command.multicolour ?? existing.multicolour,
        )
      }
      return
    }

    case 'character/paint-pixel': {
      requireIntegerRange(
        command.characterIndex,
        0,
        draft.characters.length - 1,
        'Character index',
      )
      requireIntegerRange(command.row, 0, draft.target.characterHeight - 1, 'Character row')

      const character = draft.characters[command.characterIndex]
      if (character === undefined) {
        throw new InvalidProjectCommandError('Character does not exist')
      }

      const currentRow = character.rows[command.row] ?? 0
      if (command.mode === 'hires') {
        if (command.source !== 'background' && command.source !== 'character') {
          throw new InvalidProjectCommandError(
            'Hires pixels can reference only background or character colour',
          )
        }
        requireIntegerRange(command.column, 0, 7, 'Hires pixel column')
        const mask = 1 << (7 - command.column)
        character.rows[command.row] =
          command.source === 'character' ? currentRow | mask : currentRow & ~mask
        return
      }

      requireIntegerRange(command.column, 0, 3, 'Multicolour pixel column')
      const shift = 6 - command.column * 2
      const mask = 0b11 << shift
      const selector = pixelSourceValue(command.source) << shift
      character.rows[command.row] = (currentRow & ~mask) | selector
      return
    }

    case 'screen/resize-all': {
      requireIntegerRange(command.columns, 1, VIC_STANDARD_COLUMNS, 'Screen columns')
      requireIntegerRange(command.rows, 1, VIC_STANDARD_ROWS, 'Screen rows')
      const oldColumns = draft.target.columns
      const oldRows = draft.target.rows

      for (const screen of draft.screens) {
        screen.characterRam = resizeArray(
          screen.characterRam,
          oldColumns,
          oldRows,
          command.columns,
          command.rows,
          32,
        )
        screen.colourRam = resizeArray(
          screen.colourRam,
          oldColumns,
          oldRows,
          command.columns,
          command.rows,
          1,
        )
      }
      draft.target.columns = command.columns
      draft.target.rows = command.rows
      return
    }

    case 'character/set-height':
      if (draft.target.characterHeight === command.height) {
        return
      }
      for (const character of draft.characters) {
        const replacement = createBlankCharacter(command.height).rows.slice()
        const copiedRows = Math.min(character.rows.length, command.height)
        for (let row = 0; row < copiedRows; row += 1) {
          replacement[row] = character.rows[row] ?? 0
        }
        character.rows = replacement
      }
      draft.target.characterHeight = command.height
      return

    case 'screen/add':
      if (draft.screens.length >= VIC_MAX_SCREENS) {
        throw new InvalidProjectCommandError(`A project can contain at most ${VIC_MAX_SCREENS} screens`)
      }
      if (draft.screens.some((screen) => screen.id === command.id)) {
        throw new InvalidProjectCommandError(`Screen id ${command.id} already exists`)
      }
      if (command.id.trim().length === 0 || command.name.trim().length === 0) {
        throw new InvalidProjectCommandError('Screen id and name cannot be empty')
      }
      draft.screens.push(
        createBlankScreen(
          command.id,
          command.name.trim(),
          draft.target.columns,
          draft.target.rows,
        ),
      )
      return

    case 'screen/remove': {
      if (draft.screens.length === 1) {
        throw new InvalidProjectCommandError('A project must retain at least one screen')
      }
      const index = draft.screens.findIndex((screen) => screen.id === command.screenId)
      if (index < 0) {
        throw new InvalidProjectCommandError(`Screen ${command.screenId} does not exist`)
      }
      draft.screens.splice(index, 1)
      return
    }

    case 'project/replace':
      return command.project

    case 'project/batch':
      for (const nestedCommand of command.commands) {
        const replacement = mutateProject(draft, nestedCommand)
        if (replacement !== undefined) {
          throw new InvalidProjectCommandError(
            'Replacing the entire project is not supported inside a batch',
          )
        }
      }
      return

    default: {
      const exhaustive: never = command
      throw new InvalidProjectCommandError(`Unsupported command ${String(exhaustive)}`)
    }
  }
}

