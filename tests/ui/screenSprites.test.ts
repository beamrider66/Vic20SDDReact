import { describe, expect, it } from 'vitest'
import { createSpriteLayoutCommands } from '../../src/ui/screen/sprites'

const selection = {
  anchorRow: 2,
  anchorColumn: 3,
  focusRow: 1,
  focusColumn: 1,
}

describe('screen sprite layouts', () => {
  it('lays characters left-to-right by rows and wraps at the hardware limit', () => {
    const commands = createSpriteLayoutCommands(
      'screen-0',
      5,
      selection,
      254,
      256,
      6,
      true,
      { character: false, characterColour: false, multicolour: false },
      'rows',
    )

    expect(commands.map(({ cellIndex, character }) => ({ cellIndex, character }))).toEqual([
      { cellIndex: 6, character: 254 },
      { cellIndex: 7, character: 255 },
      { cellIndex: 8, character: 0 },
      { cellIndex: 11, character: 1 },
      { cellIndex: 12, character: 2 },
      { cellIndex: 13, character: 3 },
    ])
    expect(commands.every((command) =>
      command.characterColour === undefined && command.multicolour === undefined,
    )).toBe(true)
  })

  it('lays characters top-to-bottom by columns and applies enabled attributes', () => {
    const commands = createSpriteLayoutCommands(
      'screen-0',
      5,
      selection,
      32,
      256,
      6,
      true,
      { character: true, characterColour: true, multicolour: true },
      'columns',
    )

    expect(commands.map(({ cellIndex, character }) => ({ cellIndex, character }))).toEqual([
      { cellIndex: 6, character: 32 },
      { cellIndex: 11, character: 33 },
      { cellIndex: 7, character: 34 },
      { cellIndex: 12, character: 35 },
      { cellIndex: 8, character: 36 },
      { cellIndex: 13, character: 37 },
    ])
    expect(commands.every((command) =>
      command.characterColour === 6 && command.multicolour === true,
    )).toBe(true)
  })
})
