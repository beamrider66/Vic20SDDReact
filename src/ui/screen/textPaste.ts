import type { SetScreenCellCommand } from '../../domain/commands'
import { normalizeScreenSelection, type ScreenSelection } from './selection'
import {
  nextScreenTypingCursor,
  vic20ScreenCodeForKeyboardKey,
  type ScreenTypingCursor,
} from './typing'

export function createScreenTextPaste(
  text: string,
  screenId: string,
  columns: number,
  rows: number,
  selection: ScreenSelection,
  characterBase: number,
  characterColour: number,
): {
  readonly commands: readonly SetScreenCellCommand[]
  readonly cursor: ScreenTypingCursor
} {
  const bounds = normalizeScreenSelection(selection)
  const firstColumn = bounds.firstColumn
  let row = bounds.firstRow
  let column = firstColumn
  let cursor = { row, column }
  const commands: SetScreenCellCommand[] = []

  // Defer wrapping until another character arrives, so a newline after an
  // exactly full line does not introduce an extra blank line.
  for (const key of text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ')) {
    if (key === '\n') {
      row += 1
      column = firstColumn
      if (row >= rows) break
      cursor = { row, column }
      continue
    }
    const character = vic20ScreenCodeForKeyboardKey(key, characterBase)
    if (character === undefined) continue
    if (column >= columns) {
      row += 1
      column = firstColumn
    }
    if (row >= rows) break
    commands.push({
      type: 'screen/set-cell',
      screenId,
      cellIndex: row * columns + column,
      character,
      characterColour,
      multicolour: false,
    })
    cursor = column === columns - 1 && row < rows - 1
      ? { row: row + 1, column: firstColumn }
      : nextScreenTypingCursor({ row, column }, columns, rows)
    column += 1
  }
  return { commands, cursor }
}
