import { describe, expect, it } from 'vitest'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'
import { createScreenTextPaste } from '../../src/ui/screen/textPaste'

const selection = {
  anchorRow: 0, anchorColumn: 1, focusRow: 0, focusColumn: 1,
}

describe('pasting external text into a screen', () => {
  it('maps text from the project keyboard base with a consistent Hires colour', () => {
    const result = createScreenTextPaste('aZ 9£?', 'screen-0', 12, 3, selection, 64, 6)
    expect(result.commands.map((cell) => cell.character)).toEqual([65, 90, 96, 121, 92, 127])
    expect(result.commands.map((cell) => cell.cellIndex)).toEqual([1, 2, 3, 4, 5, 6])
    expect(result.commands.every((cell) =>
      cell.characterColour === 6 && cell.multicolour === false)).toBe(true)
    expect(result.cursor).toEqual({ row: 0, column: 7 })
  })

  it('preserves multiline indentation for Windows, Unix, and Mac line endings', () => {
    const result = createScreenTextPaste('A\r\nB\n\nC\rD', 'screen-0', 6, 5, selection, 0, 1)
    expect(result.commands.map((cell) => cell.cellIndex)).toEqual([1, 7, 19, 25])
    expect(result.commands.map((cell) => cell.character)).toEqual([1, 2, 3, 4])
    expect(result.cursor).toEqual({ row: 4, column: 2 })
  })

  it('wraps long lines without adding a blank row after an exactly full line', () => {
    const result = createScreenTextPaste('ABC\nDEFG', 'screen-0', 4, 3, selection, 0, 1)
    expect(result.commands.map((cell) => cell.cellIndex)).toEqual([1, 2, 3, 5, 6, 7, 9])
    expect(result.cursor).toEqual({ row: 2, column: 2 })
  })

  it('clips at the bottom without repeatedly overwriting the last cell', () => {
    const result = createScreenTextPaste('ABCDEFGHI\nJ', 'screen-0', 4, 2, selection, 0, 1)
    expect(result.commands.map((cell) => cell.character)).toEqual([1, 2, 3, 4, 5, 6])
    expect(result.commands.map((cell) => cell.cellIndex)).toEqual([1, 2, 3, 5, 6, 7])
    expect(result.cursor).toEqual({ row: 1, column: 3 })
  })

  it('uses the normalized top-left of a reversed selection', () => {
    const result = createScreenTextPaste('AB', 'screen-0', 6, 4, {
      anchorRow: 3, anchorColumn: 5, focusRow: 1, focusColumn: 2,
    }, 0, 1)
    expect(result.commands.map((cell) => cell.cellIndex)).toEqual([8, 9])
  })

  it('expands tabs into spaces and ignores unsupported characters', () => {
    const result = createScreenTextPaste('a\t😀ß\u0000B', 'screen-0', 12, 3, selection, 0, 1)
    expect(result.commands.map((cell) => cell.character)).toEqual([1, 32, 32, 32, 32, 2])
  })

  it('ignores characters beyond the end of the shifted map', () => {
    const result = createScreenTextPaste('AF?E', 'screen-0', 8, 2, selection, 250, 1)
    expect(result.commands.map((cell) => cell.character)).toEqual([251, 255])
    expect(createScreenTextPaste('😀\u0000', 'screen-0', 8, 2, selection, 0, 1).commands)
      .toEqual([])
  })

  it('undoes and redoes the complete paste, including colours, in one step', () => {
    const original = createDefaultProject({ columns: 6, rows: 3 })
    original.screens[0]!.colourRam.fill(10)
    const history = new ProjectHistory(original)
    const result = createScreenTextPaste('Hello\r\nWorld', 'screen-0', 6, 3, selection, 0, 7)
    history.execute('Paste text', { type: 'project/batch', commands: result.commands })
    const pasted = history.project
    expect(pasted.screens[0]!.characterRam.slice(1, 6)).toEqual([8, 5, 12, 12, 15])
    expect(pasted.screens[0]!.colourRam.slice(1, 6)).toEqual([7, 7, 7, 7, 7])
    history.undo()
    expect(history.project).toEqual(original)
    history.redo()
    expect(history.project).toEqual(pasted)
  })
})
