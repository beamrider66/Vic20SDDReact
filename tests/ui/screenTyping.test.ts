import { describe, expect, it } from 'vitest'
import {
  moveScreenSelectionByKey,
  nextScreenTypingCursor,
  nextScreenTypingLine,
  previousScreenTypingCursor,
  screenTypingCursorForCharacter,
  singleCellTypingCursor,
  vic20ScreenCodeForKeyboardKey,
} from '../../src/ui/screen/typing'

describe('screen keyboard typing', () => {
  it('locates the initial cursor character on the screen', () => {
    expect(screenTypingCursorForCharacter(
      [32, 32, 32, 32, 160, 32],
      3,
      160,
    )).toEqual({ row: 1, column: 1 })
    expect(screenTypingCursorForCharacter([32, 32], 2, 160)).toBeUndefined()
  })

  it('uses the legacy uppercase/graphics keyboard map', () => {
    expect(vic20ScreenCodeForKeyboardKey('@')).toBe(0)
    expect(vic20ScreenCodeForKeyboardKey('A')).toBe(1)
    expect(vic20ScreenCodeForKeyboardKey('z')).toBe(26)
    expect(vic20ScreenCodeForKeyboardKey('[')).toBe(27)
    expect(vic20ScreenCodeForKeyboardKey('£')).toBe(28)
    expect(vic20ScreenCodeForKeyboardKey(']')).toBe(29)
    expect(vic20ScreenCodeForKeyboardKey(' ')).toBe(32)
    expect(vic20ScreenCodeForKeyboardKey('?')).toBe(63)
    expect(vic20ScreenCodeForKeyboardKey('^')).toBeUndefined()
    expect(vic20ScreenCodeForKeyboardKey('Enter')).toBeUndefined()
  })

  it('offsets the keyboard map from the project character base', () => {
    expect(vic20ScreenCodeForKeyboardKey('@', 64)).toBe(64)
    expect(vic20ScreenCodeForKeyboardKey('A', 64)).toBe(65)
    expect(vic20ScreenCodeForKeyboardKey('z', 64)).toBe(90)
    expect(vic20ScreenCodeForKeyboardKey(' ', 64)).toBe(96)
    expect(vic20ScreenCodeForKeyboardKey('?', 64)).toBe(127)
  })

  it('ignores translated characters that overflow character memory', () => {
    expect(vic20ScreenCodeForKeyboardKey('@', 250)).toBe(250)
    expect(vic20ScreenCodeForKeyboardKey('A', 250)).toBe(251)
    expect(vic20ScreenCodeForKeyboardKey('E', 250)).toBe(255)
    expect(vic20ScreenCodeForKeyboardKey('F', 250)).toBeUndefined()
    expect(vic20ScreenCodeForKeyboardKey('?', 250)).toBeUndefined()
  })

  it('recognizes only a single selected cell as a typing cursor', () => {
    expect(singleCellTypingCursor({
      anchorRow: 2,
      anchorColumn: 3,
      focusRow: 2,
      focusColumn: 3,
    })).toEqual({ row: 2, column: 3 })
    expect(singleCellTypingCursor({
      anchorRow: 2,
      anchorColumn: 3,
      focusRow: 2,
      focusColumn: 4,
    })).toBeUndefined()
  })

  it('wraps typing and backspace cursors between rows without leaving the screen', () => {
    expect(nextScreenTypingCursor({ row: 1, column: 2 }, 3, 3))
      .toEqual({ row: 2, column: 0 })
    expect(nextScreenTypingCursor({ row: 2, column: 2 }, 3, 3))
      .toEqual({ row: 2, column: 2 })
    expect(previousScreenTypingCursor({ row: 2, column: 0 }, 3))
      .toEqual({ row: 1, column: 2 })
    expect(previousScreenTypingCursor({ row: 0, column: 0 }, 3))
      .toEqual({ row: 0, column: 0 })
    expect(nextScreenTypingLine({ row: 1, column: 2 }, 3))
      .toEqual({ row: 2, column: 0 })
  })

  it('moves or extends the selection with arrow keys', () => {
    const selection = {
      anchorRow: 1,
      anchorColumn: 1,
      focusRow: 1,
      focusColumn: 1,
    }
    expect(moveScreenSelectionByKey(
      selection,
      'ArrowRight',
      false,
      3,
      3,
    )).toEqual({
      anchorRow: 1,
      anchorColumn: 2,
      focusRow: 1,
      focusColumn: 2,
    })
    expect(moveScreenSelectionByKey(
      selection,
      'ArrowDown',
      true,
      3,
      3,
    )).toEqual({
      anchorRow: 1,
      anchorColumn: 1,
      focusRow: 2,
      focusColumn: 1,
    })
  })
})
