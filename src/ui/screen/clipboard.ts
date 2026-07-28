import { decodeColourCell } from '../../domain/colour'
import type { SetScreenCellCommand } from '../../domain/commands'
import type { HardwareProfile } from '../../hardware'
import {
  normalizeScreenSelection,
  screenSelectionCellIndices,
  type ScreenSelection,
} from './selection'
import {
  ALL_SCREEN_AFFECTS,
  screenAttributesForAffects,
  type ScreenAffects,
} from './affects'

export interface ScreenClipboardCell {
  readonly character: number
  readonly characterColour: number
  readonly multicolour: boolean
}

export interface ScreenClipboard {
  readonly columns: number
  readonly rows: number
  readonly cells: readonly ScreenClipboardCell[]
}

export interface ScreenClipboardSource {
  readonly characterRam: readonly number[]
  readonly colourRam: readonly number[]
}

export function copyScreenSelection(
  hardware: HardwareProfile,
  screen: ScreenClipboardSource,
  screenColumns: number,
  selection: ScreenSelection,
): ScreenClipboard {
  const bounds = normalizeScreenSelection(selection)
  const cells = screenSelectionCellIndices(selection, screenColumns).map(
    (cellIndex): ScreenClipboardCell => {
      const colourCell = decodeColourCell(
        hardware,
        screen.colourRam[cellIndex] ?? 0,
      )
      return {
        character: screen.characterRam[cellIndex] ?? 0,
        characterColour: colourCell.characterColour,
        multicolour: colourCell.multicolour,
      }
    },
  )
  return {
    columns: bounds.columnCount,
    rows: bounds.rowCount,
    cells,
  }
}

export function createCutSelectionCommands(
  screenId: string,
  screenColumns: number,
  selection: ScreenSelection,
  backgroundCharacter: number,
): readonly SetScreenCellCommand[] {
  return screenSelectionCellIndices(selection, screenColumns).map((cellIndex) => ({
    type: 'screen/set-cell',
    screenId,
    cellIndex,
    character: backgroundCharacter,
    characterColour: 0,
    multicolour: false,
  }))
}

export function createPasteSelectionCommands(
  clipboard: ScreenClipboard,
  affects: ScreenAffects,
  screenId: string,
  screenColumns: number,
  screenRows: number,
  destination: ScreenSelection,
): readonly SetScreenCellCommand[] {
  const destinationBounds = normalizeScreenSelection(destination)
  const commands: SetScreenCellCommand[] = []

  for (let row = 0; row < clipboard.rows; row += 1) {
    const targetRow = destinationBounds.firstRow + row
    if (targetRow >= screenRows) {
      break
    }
    for (let column = 0; column < clipboard.columns; column += 1) {
      const targetColumn = destinationBounds.firstColumn + column
      if (targetColumn >= screenColumns) {
        break
      }
      const cell = clipboard.cells[row * clipboard.columns + column]
      if (cell === undefined) {
        continue
      }
      commands.push({
        type: 'screen/set-cell',
        screenId,
        cellIndex: targetRow * screenColumns + targetColumn,
        ...screenAttributesForAffects(affects, cell),
      })
    }
  }

  return commands
}

export function createDropSelectionCommands(
  hardware: HardwareProfile,
  screen: ScreenClipboardSource,
  screenId: string,
  screenColumns: number,
  screenRows: number,
  source: ScreenSelection,
  destination: ScreenSelection,
  copy: boolean,
  backgroundCharacter: number,
): readonly SetScreenCellCommand[] {
  const sourceBounds = normalizeScreenSelection(source)
  const destinationBounds = normalizeScreenSelection(destination)
  if (
    sourceBounds.firstRow === destinationBounds.firstRow &&
    sourceBounds.firstColumn === destinationBounds.firstColumn
  ) {
    return []
  }

  const clipboard = copyScreenSelection(
    hardware,
    screen,
    screenColumns,
    source,
  )
  const pasteCommands = createPasteSelectionCommands(
    clipboard,
    ALL_SCREEN_AFFECTS,
    screenId,
    screenColumns,
    screenRows,
    destination,
  )
  return copy
    ? pasteCommands
    : [
        ...createCutSelectionCommands(
          screenId,
          screenColumns,
          source,
          backgroundCharacter,
        ),
        ...pasteCommands,
      ]
}
