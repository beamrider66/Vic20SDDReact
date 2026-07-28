import { describe, expect, it } from 'vitest'
import {
  ALL_SCREEN_AFFECTS,
  describeScreenAffects,
  screenAttributesForAffects,
  toggleScreenAffect,
} from '../../src/ui/screen/affects'

describe('Screen Affects mask', () => {
  it('summarizes the enabled attributes compactly', () => {
    expect(describeScreenAffects(ALL_SCREEN_AFFECTS)).toBe('All')
    expect(describeScreenAffects({
      character: true,
      characterColour: false,
      multicolour: true,
    })).toBe('Character + MC (Multicolor) state')
    expect(describeScreenAffects({
      character: false,
      characterColour: true,
      multicolour: false,
    })).toBe('Colour')
  })

  it('never allows the final enabled attribute to be suppressed', () => {
    const colourOnly = {
      character: false,
      characterColour: true,
      multicolour: false,
    }

    expect(toggleScreenAffect(colourOnly, 'characterColour')).toBe(colourOnly)
    expect(toggleScreenAffect(colourOnly, 'character')).toEqual({
      character: true,
      characterColour: true,
      multicolour: false,
    })
  })

  it('emits only the cell attributes enabled by the mask', () => {
    expect(screenAttributesForAffects(
      { character: true, characterColour: false, multicolour: true },
      { character: 65, characterColour: 6, multicolour: true },
    )).toEqual({ character: 65, multicolour: true })
  })
})
