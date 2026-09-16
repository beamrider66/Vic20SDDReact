import type { Draft } from 'immer'
import { decodeColourCell, encodeColourCell, pixelSourceValue } from './colour'
import {
  assertSupportedScreenGeometry,
  assertTileGeometry,
  createBlankCharacter,
  createBlankScreen,
  createBlankTile,
} from './project'
import {
  MAX_PROJECT_SCREENS,
  MAX_TILE_COUNT,
  type CharacterHeight,
  type CharacterMode,
  type GlobalColourRegister,
  type PixelColourSource,
  type ProjectState,
} from './types'
import { getHardwareProfile } from '../hardware'

export type ProjectCommand =
  | RenameProjectCommand
  | SetBackgroundCharacterCommand
  | SetKeyboardCharacterBaseCommand
  | SetGlobalColourCommand
  | SetPaletteCommand
  | SetScreenCellCommand
  | PaintCharacterPixelCommand
  | ReplaceCharacterBitmapCommand
  | RemapScreenCharactersCommand
  | ResizeProjectScreensCommand
  | SetCharacterHeightCommand
  | AddScreenCommand
  | RemoveScreenCommand
  | SetTileGeometryCommand
  | SetTileMapSizeCommand
  | SetTileMapCellCommand
  | SetTileCharCellCommand
  | AddTileCommand
  | RemoveTileCommand
  | ReplaceProjectCommand
  | BatchProjectCommand

export interface RenameProjectCommand {
  readonly type: 'project/rename'
  readonly name: string
}

export interface SetBackgroundCharacterCommand {
  readonly type: 'project/set-background-character'
  readonly character: number
}

export interface SetKeyboardCharacterBaseCommand {
  readonly type: 'project/set-keyboard-character-base'
  readonly character: number
}

export interface SetGlobalColourCommand {
  readonly type: 'register/set-colour'
  readonly register: GlobalColourRegister
  readonly value: number
}

export interface SetPaletteCommand {
  readonly type: 'target/set-palette'
  readonly paletteId: string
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

export interface ReplaceCharacterBitmapCommand {
  readonly type: 'character/replace-bitmap'
  readonly characterIndex: number
  readonly rows: readonly number[]
}

export interface RemapScreenCharactersCommand {
  readonly type: 'screen/remap-characters'
  readonly mappings: readonly {
    readonly source: number
    readonly target: number
  }[]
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

export interface SetTileGeometryCommand {
  readonly type: 'tile/geometry'
  readonly charRows: number
  readonly charCols: number
}

export interface SetTileMapSizeCommand {
  readonly type: 'tilemap/resize'
  readonly rows: number
  readonly cols: number
}

export interface SetTileMapCellCommand {
  readonly type: 'tilemap/set-cell'
  readonly cellIndex: number
  readonly tileIndex: number
}

export interface SetTileCharCellCommand {
  readonly type: 'tile/set-char-cell'
  readonly tileIndex: number
  readonly charCellIndex: number
  readonly character: number
}

export interface AddTileCommand {
  readonly type: 'tile/add'
}

export interface RemoveTileCommand {
  readonly type: 'tile/remove'
  readonly tileIndex: number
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

function resizeTileCharCells(
  source: readonly number[],
  oldCols: number,
  oldRows: number,
  newCols: number,
  newRows: number,
): number[] {
  const target = Array.from({ length: newCols * newRows }, () => 0)
  const copiedRows = Math.min(oldRows, newRows)
  const copiedCols = Math.min(oldCols, newCols)
  for (let row = 0; row < copiedRows; row += 1) {
    for (let col = 0; col < copiedCols; col += 1) {
      target[row * newCols + col] = source[row * oldCols + col] ?? 0
    }
  }
  return target
}

function resizeTileMapCells(
  source: readonly number[],
  oldCols: number,
  oldRows: number,
  newCols: number,
  newRows: number,
): number[] {
  const target = Array.from({ length: newCols * newRows }, () => 0)
  const copiedRows = Math.min(oldRows, newRows)
  const copiedCols = Math.min(oldCols, newCols)
  for (let row = 0; row < copiedRows; row += 1) {
    for (let col = 0; col < copiedCols; col += 1) {
      target[row * newCols + col] = source[row * oldCols + col] ?? 0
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

    case 'project/set-background-character': {
      const hardware = getHardwareProfile(draft.target.hardware)
      requireIntegerRange(
        command.character,
        0,
        hardware.character.count - 1,
        'Background character',
      )
      draft.backgroundCharacter = command.character
      return
    }

    case 'project/set-keyboard-character-base': {
      const hardware = getHardwareProfile(draft.target.hardware)
      requireIntegerRange(
        command.character,
        0,
        hardware.character.count - 1,
        'Keyboard character base',
      )
      draft.keyboardCharacterBase = command.character
      return
    }

    case 'register/set-colour': {
      const hardware = getHardwareProfile(draft.target.hardware)
      const definition = hardware.colourRegisters.find(
        (candidate) => candidate.id === command.register,
      )
      if (definition === undefined) {
        throw new InvalidProjectCommandError(
          `Register ${command.register} is not available on ${hardware.displayName}`,
        )
      }
      requireIntegerRange(
        command.value,
        definition.range.minimum,
        definition.range.maximum,
        `${definition.label} colour`,
      )
      draft.registers[command.register] = command.value
      return
    }

    case 'target/set-palette': {
      const hardware = getHardwareProfile(draft.target.hardware)
      if (!hardware.palettes.some((palette) => palette.id === command.paletteId)) {
        throw new InvalidProjectCommandError(
          `Palette ${command.paletteId} is not available for ${hardware.displayName}`,
        )
      }
      draft.target.paletteId = command.paletteId
      return
    }

    case 'screen/set-cell': {
      const screen = findScreen(draft, command.screenId)
      requireIntegerRange(command.cellIndex, 0, screen.characterRam.length - 1, 'Cell index')

      if (command.character !== undefined) {
        const hardware = getHardwareProfile(draft.target.hardware)
        requireIntegerRange(
          command.character,
          0,
          hardware.character.count - 1,
          'Character index',
        )
        screen.characterRam[command.cellIndex] = command.character
      }

      if (command.characterColour !== undefined || command.multicolour !== undefined) {
        const hardware = getHardwareProfile(draft.target.hardware)
        const existing = decodeColourCell(
          hardware,
          screen.colourRam[command.cellIndex] ?? 0,
        )
        screen.colourRam[command.cellIndex] = encodeColourCell(
          hardware,
          command.characterColour ?? existing.characterColour,
          command.multicolour ?? existing.multicolour,
        )
      }
      return
    }

    case 'character/paint-pixel': {
      const hardware = getHardwareProfile(draft.target.hardware)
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
        requireIntegerRange(
          command.column,
          0,
          hardware.character.width - 1,
          'Hires pixel column',
        )
        const mask = 1 << (hardware.character.width - 1 - command.column)
        character.rows[command.row] =
          command.source === 'character' ? currentRow | mask : currentRow & ~mask
        return
      }

      requireIntegerRange(
        command.column,
        0,
        hardware.character.width / 2 - 1,
        'Multicolour pixel column',
      )
      const shift = hardware.character.width - 2 - command.column * 2
      const mask = 0b11 << shift
      const selector = pixelSourceValue(hardware, command.source) << shift
      character.rows[command.row] = (currentRow & ~mask) | selector
      return
    }

    case 'character/replace-bitmap': {
      requireIntegerRange(
        command.characterIndex,
        0,
        draft.characters.length - 1,
        'Character index',
      )
      if (command.rows.length !== draft.target.characterHeight) {
        throw new InvalidProjectCommandError(
          `Character bitmap must contain ${draft.target.characterHeight} rows`,
        )
      }
      command.rows.forEach((row, index) => {
        requireIntegerRange(row, 0, 255, `Character row ${index}`)
      })
      const character = draft.characters[command.characterIndex]
      if (character === undefined) {
        throw new InvalidProjectCommandError('Character does not exist')
      }
      character.rows = [...command.rows]
      return
    }

    case 'screen/remap-characters': {
      const hardware = getHardwareProfile(draft.target.hardware)
      const mappings = new Map<number, number>()
      command.mappings.forEach(({ source, target }) => {
        requireIntegerRange(
          source,
          0,
          hardware.character.count - 1,
          'Source character index',
        )
        requireIntegerRange(
          target,
          0,
          hardware.character.count - 1,
          'Target character index',
        )
        if (mappings.has(source)) {
          throw new InvalidProjectCommandError(
            `Character ${source} has more than one relocation target`,
          )
        }
        mappings.set(source, target)
      })
      for (const screen of draft.screens) {
        screen.characterRam = screen.characterRam.map(
          (character) => mappings.get(character) ?? character,
        )
      }
      return
    }

    case 'screen/resize-all': {
      try {
        assertSupportedScreenGeometry(command.columns, command.rows)
      } catch (error) {
        throw new InvalidProjectCommandError(
          error instanceof Error ? error.message : 'Unsupported screen geometry',
        )
      }
      const oldColumns = draft.target.columns
      const oldRows = draft.target.rows
      const initialCharacterColour = getHardwareProfile(
        draft.target.hardware,
      ).character.initialForeground

      for (const screen of draft.screens) {
        screen.characterRam = resizeArray(
          screen.characterRam,
          oldColumns,
          oldRows,
          command.columns,
          command.rows,
          draft.backgroundCharacter,
        )
        screen.colourRam = resizeArray(
          screen.colourRam,
          oldColumns,
          oldRows,
          command.columns,
          command.rows,
          initialCharacterColour,
        )
      }
      draft.target.columns = command.columns
      draft.target.rows = command.rows
      return
    }

    case 'character/set-height':
      if (
        !getHardwareProfile(draft.target.hardware).character.supportedHeights.includes(
          command.height,
        )
      ) {
        throw new InvalidProjectCommandError(
          `Character height ${command.height} is not supported by ${draft.target.hardware}`,
        )
      }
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
      if (draft.screens.length >= MAX_PROJECT_SCREENS) {
        throw new InvalidProjectCommandError(`A project can contain at most ${MAX_PROJECT_SCREENS} screens`)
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
          getHardwareProfile(draft.target.hardware).character.initialForeground,
          draft.backgroundCharacter,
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

    case 'tile/geometry': {
      try {
        assertTileGeometry(
          command.charRows,
          command.charCols,
          draft.tileMap.rows,
          draft.tileMap.cols,
        )
      } catch (error) {
        throw new InvalidProjectCommandError(
          error instanceof Error ? error.message : 'Unsupported tile geometry',
        )
      }
      const { charRows, charCols } = command
      if (charRows === draft.tileSet.charRows && charCols === draft.tileSet.charCols) {
        return
      }
      draft.tileSet.tiles = draft.tileSet.tiles.map((tile) => ({
        charCells: resizeTileCharCells(
          tile.charCells,
          draft.tileSet.charCols,
          draft.tileSet.charRows,
          charCols,
          charRows,
        ),
      }))
      draft.tileSet.charRows = charRows
      draft.tileSet.charCols = charCols
      return
    }

    case 'tilemap/resize': {
      try {
        assertTileGeometry(
          draft.tileSet.charRows,
          draft.tileSet.charCols,
          command.rows,
          command.cols,
        )
      } catch (error) {
        throw new InvalidProjectCommandError(
          error instanceof Error ? error.message : 'Unsupported tile map size',
        )
      }
      const { rows, cols } = command
      if (rows === draft.tileMap.rows && cols === draft.tileMap.cols) {
        return
      }
      draft.tileMap.cells = resizeTileMapCells(
        draft.tileMap.cells,
        draft.tileMap.cols,
        draft.tileMap.rows,
        cols,
        rows,
      )
      draft.tileMap.rows = rows
      draft.tileMap.cols = cols
      return
    }

    case 'tilemap/set-cell': {
      const { cells } = draft.tileMap
      requireIntegerRange(command.cellIndex, 0, cells.length - 1, 'Tile map cell')
      const maxTileIndex = draft.tileSet.tiles.length - 1
      requireIntegerRange(command.tileIndex, 0, maxTileIndex, 'Tile index')
      cells[command.cellIndex] = command.tileIndex
      return
    }

    case 'tile/set-char-cell': {
      const tile = draft.tileSet.tiles[command.tileIndex]
      if (tile === undefined) {
        throw new InvalidProjectCommandError(`Tile ${command.tileIndex} does not exist`)
      }
      requireIntegerRange(
        command.charCellIndex,
        0,
        tile.charCells.length - 1,
        'Tile character cell',
      )
      const hardware = getHardwareProfile(draft.target.hardware)
      requireIntegerRange(
        command.character,
        0,
        hardware.character.count - 1,
        'Character index',
      )
      tile.charCells[command.charCellIndex] = command.character
      return
    }

    case 'tile/add': {
      if (draft.tileSet.tiles.length >= MAX_TILE_COUNT) {
        throw new InvalidProjectCommandError(
          `A tile set can contain at most ${MAX_TILE_COUNT} tiles`,
        )
      }
      draft.tileSet.tiles.push(
        createBlankTile(draft.tileSet.charRows, draft.tileSet.charCols),
      )
      return
    }

    case 'tile/remove': {
      if (draft.tileSet.tiles.length <= 1) {
        throw new InvalidProjectCommandError('A tile set must retain at least one tile')
      }
      const index = draft.tileSet.tiles.findIndex(
        (_, tileIndex) => tileIndex === command.tileIndex,
      )
      if (index < 0) {
        throw new InvalidProjectCommandError(`Tile ${command.tileIndex} does not exist`)
      }
      draft.tileSet.tiles.splice(index, 1)
      draft.tileMap.cells = draft.tileMap.cells.map((tileIndex) => {
        if (tileIndex === index) return 0
        if (tileIndex > index) return tileIndex - 1
        return tileIndex
      })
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
