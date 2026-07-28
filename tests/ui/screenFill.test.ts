import { describe, expect, it } from 'vitest'
import {
  createClearSelectionCommands,
  createFillSelectionCommands,
} from '../../src/ui/screen/fill'
import { ALL_SCREEN_AFFECTS } from '../../src/ui/screen/affects'

describe('screen selection fill', () => {
  it('fills every selected cell with all active hardware attributes', () => {
    expect(createFillSelectionCommands(
      'screen-0',
      [2, 3, 7],
      65,
      6,
      true,
      ALL_SCREEN_AFFECTS,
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

  it('omits attributes disabled by Affects', () => {
    expect(createFillSelectionCommands(
      'screen-0',
      [2],
      65,
      6,
      true,
      { character: true, characterColour: false, multicolour: true },
    )).toEqual([{
      type: 'screen/set-cell',
      screenId: 'screen-0',
      cellIndex: 2,
      character: 65,
      multicolour: true,
    }])
  })

  it('clears only the character index using the project background character', () => {
    expect(createClearSelectionCommands('screen-0', [2, 7], 160)).toEqual([
      {
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex: 2,
        character: 160,
      },
      {
        type: 'screen/set-cell',
        screenId: 'screen-0',
        cellIndex: 7,
        character: 160,
      },
    ])
  })
})
