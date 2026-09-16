import type { ScreenSelection } from './selection'

export interface ScreenTypingCursor {
  readonly row: number
  readonly column: number
}

export function screenTypingCursorForCharacter(
  characters: readonly number[],
  columns: number,
  character: number,
): ScreenTypingCursor | undefined {
  if (columns < 1) {
    return undefined
  }
  const cellIndex = characters.indexOf(character)
  return cellIndex < 0
    ? undefined
    : {
        row: Math.floor(cellIndex / columns),
        column: cellIndex % columns,
      }
}

export function vic20ScreenCodeForKeyboardKey(
  key: string,
  characterBase = 0,
): number | undefined {
  if (
    Array.from(key).length !== 1 ||
    !Number.isInteger(characterBase) ||
    characterBase < 0 ||
    characterBase > 255
  ) {
    return undefined
  }
  const translatedCharacter = (offset: number): number | undefined => {
    const character = characterBase + offset
    return character <= 255 ? character : undefined
  }
  const upper = key.toUpperCase()
  if (upper.length === 1 && upper >= 'A' && upper <= 'Z') {
    return translatedCharacter(upper.charCodeAt(0) - 64)
  }
  if (key === '@') {
    return translatedCharacter(0)
  }
  if (key === '[') {
    return translatedCharacter(27)
  }
  if (key === '£') {
    return translatedCharacter(28)
  }
  if (key === ']') {
    return translatedCharacter(29)
  }
  const code = key.charCodeAt(0)
  return code >= 32 && code <= 63 ? translatedCharacter(code) : undefined
}

export function singleCellTypingCursor(
  selection: ScreenSelection | undefined,
): ScreenTypingCursor | undefined {
  return selection !== undefined &&
    selection.anchorRow === selection.focusRow &&
    selection.anchorColumn === selection.focusColumn
    ? { row: selection.anchorRow, column: selection.anchorColumn }
    : undefined
}

export function screenSelectionAtCursor(
  cursor: ScreenTypingCursor,
): ScreenSelection {
  return {
    anchorRow: cursor.row,
    anchorColumn: cursor.column,
    focusRow: cursor.row,
    focusColumn: cursor.column,
  }
}

export function nextScreenTypingCursor(
  cursor: ScreenTypingCursor,
  columns: number,
  rows: number,
): ScreenTypingCursor {
  if (cursor.column < columns - 1) {
    return { row: cursor.row, column: cursor.column + 1 }
  }
  return cursor.row < rows - 1
    ? { row: cursor.row + 1, column: 0 }
    : cursor
}

export function previousScreenTypingCursor(
  cursor: ScreenTypingCursor,
  columns: number,
): ScreenTypingCursor {
  if (cursor.column > 0) {
    return { row: cursor.row, column: cursor.column - 1 }
  }
  return cursor.row > 0
    ? { row: cursor.row - 1, column: columns - 1 }
    : cursor
}

export function nextScreenTypingLine(
  cursor: ScreenTypingCursor,
  rows: number,
): ScreenTypingCursor {
  return cursor.row < rows - 1
    ? { row: cursor.row + 1, column: 0 }
    : cursor
}

export function moveScreenSelectionByKey(
  selection: ScreenSelection,
  key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
  extend: boolean,
  columns: number,
  rows: number,
): ScreenSelection {
  const origin = extend
    ? { row: selection.focusRow, column: selection.focusColumn }
    : { row: selection.anchorRow, column: selection.anchorColumn }
  const delta = {
    ArrowUp: { row: -1, column: 0 },
    ArrowDown: { row: 1, column: 0 },
    ArrowLeft: { row: 0, column: -1 },
    ArrowRight: { row: 0, column: 1 },
  }[key]
  const target = {
    row: Math.max(0, Math.min(rows - 1, origin.row + delta.row)),
    column: Math.max(0, Math.min(columns - 1, origin.column + delta.column)),
  }
  return extend
    ? {
        ...selection,
        focusRow: target.row,
        focusColumn: target.column,
      }
    : screenSelectionAtCursor(target)
}
