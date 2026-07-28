import { describe, expect, it } from 'vitest'
import {
  sameScreenCellFocus,
  type ScreenCellFocusIdentity,
} from '../../src/ui/screen/focus'

const focus: ScreenCellFocusIdentity = {
  documentEpoch: 1,
  screenId: 'screen-0',
  cellIndex: 12,
  character: 65,
  colourCell: 6,
}

describe('screen cell focus synchronization', () => {
  it('does not reassert sync for an equivalent shared project snapshot', () => {
    expect(sameScreenCellFocus(focus, { ...focus })).toBe(true)
  })

  it.each([
    ['documentEpoch', 2],
    ['screenId', 'screen-1'],
    ['cellIndex', 13],
    ['character', 66],
    ['colourCell', 14],
  ] as const)('resynchronizes when %s changes', (property, value) => {
    expect(sameScreenCellFocus(focus, { ...focus, [property]: value })).toBe(false)
  })
})
