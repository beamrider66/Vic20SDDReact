import { describe, expect, it } from 'vitest'
import { createFillSelectionCommands } from '../../src/ui/screen/fill'

describe('screen selection fill', () => {
  it('fills every selected cell with all active hardware attributes', () => {
    expect(createFillSelectionCommands(
      'screen-0',
      [2, 3, 7],
      65,
      6,
      true,
    )).toEqual([
      {
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex: 2,
        character: 65,
        characterColour: 6,
        multicolour: true,
      },
      {
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex: 3,
        character: 65,
        characterColour: 6,
        multicolour: true,
      },
      {
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex: 7,
        character: 65,
        characterColour: 6,
        multicolour: true,
      },
    ])
  })
})
