import { describe, expect, it } from 'vitest'
import {
  describeScreenSelection,
  MIXED_SELECTION_VALUE,
  normalizeScreenSelection,
  screenSelectionCellIndices,
  summarizeScreenSelectionColours,
} from '../../src/ui/screen/selection'
import { VIC20_HARDWARE_PROFILE } from '../../src/hardware'

describe('Screen selection', () => {
  it('normalizes a rectangle dragged up and left', () => {
    expect(normalizeScreenSelection({
      anchorRow: 8,
      anchorColumn: 10,
      focusRow: 3,
      focusColumn: 4,
    })).toEqual({
      firstRow: 3,
      lastRow: 8,
      firstColumn: 4,
      lastColumn: 10,
      rowCount: 6,
      columnCount: 7,
    })
  })

  it('describes the inclusive row and column range', () => {
    expect(describeScreenSelection({
      anchorRow: 2,
      anchorColumn: 5,
      focusRow: 4,
      focusColumn: 9,
    })).toBe('R 2–4 · C 5–9 · 5×3')
    expect(describeScreenSelection({
      anchorRow: 2,
      anchorColumn: 5,
      focusRow: 4,
      focusColumn: 9,
    }, 32)).toBe('R 2–4 · C 5–9 · 5×3 [32]')
  })

  it('enumerates every cell in a reversed rectangular drag', () => {
    expect(screenSelectionCellIndices({
      anchorRow: 2,
      anchorColumn: 3,
      focusRow: 1,
      focusColumn: 1,
    }, 5)).toEqual([6, 7, 8, 11, 12, 13])
  })

  it('reports independent mixed CHAR and MC values', () => {
    expect(summarizeScreenSelectionColours(
      VIC20_HARDWARE_PROFILE,
      [1, 9, 2],
      [0, 1],
    )).toEqual({
      characterColour: 1,
      multicolour: MIXED_SELECTION_VALUE,
    })
    expect(summarizeScreenSelectionColours(
      VIC20_HARDWARE_PROFILE,
      [1, 2],
      [0, 1],
    )).toEqual({
      characterColour: MIXED_SELECTION_VALUE,
      multicolour: false,
    })
  })
})
