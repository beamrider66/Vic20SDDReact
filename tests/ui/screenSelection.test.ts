import { describe, expect, it } from 'vitest'
import {
  describeScreenSelection,
  normalizeScreenSelection,
} from '../../src/ui/screen/selection'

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
  })
})
