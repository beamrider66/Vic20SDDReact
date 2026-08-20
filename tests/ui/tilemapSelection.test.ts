import { describe, expect, it } from 'vitest'
import {
  clampTileMapSelection,
  copyTileMapSelection,
  tileMapSelectionCellIndices,
} from '../../src/ui/tilemap/selection'

describe('tile map selection clamping', () => {
  it('returns undefined for an absent selection', () => {
    expect(clampTileMapSelection(undefined, 10, 10)).toBeUndefined()
  })

  it('leaves an in-bounds selection unchanged', () => {
    const selection = { anchorRow: 1, anchorColumn: 2, focusRow: 3, focusColumn: 4 }

    expect(clampTileMapSelection(selection, 10, 10)).toEqual(selection)
  })

  it('clamps a selection that extends past the map bounds', () => {
    const clamped = clampTileMapSelection(
      { anchorRow: 8, anchorColumn: 9, focusRow: 12, focusColumn: 15 },
      10,
      10,
    )

    expect(clamped).toEqual({
      anchorRow: 8,
      anchorColumn: 9,
      focusRow: 9,
      focusColumn: 9,
    })
  })

  it('collapses a selection that falls outside a shrunk map to the corner', () => {
    // The map shrank to 2×2 but the selection is anchored at row 5. Clamping
    // pulls it back to the last valid cell so Fill/Clear/Paste stay in range.
    expect(
      clampTileMapSelection(
        { anchorRow: 5, anchorColumn: 5, focusRow: 6, focusColumn: 6 },
        2,
        2,
      ),
    ).toEqual({
      anchorRow: 1,
      anchorColumn: 1,
      focusRow: 1,
      focusColumn: 1,
    })
  })
})

describe('tile map selection clipboard', () => {
  it('copies the selected cells with relative coordinates', () => {
    const cells = [
      10, 11, 12,
      20, 21, 22,
      30, 31, 32,
    ]
    const clipboard = copyTileMapSelection(
      { anchorRow: 0, anchorColumn: 1, focusRow: 1, focusColumn: 2 },
      cells,
      3,
    )

    expect(clipboard.width).toBe(2)
    expect(clipboard.height).toBe(2)
    expect(clipboard.cells).toEqual([
      { row: 0, column: 0, tile: 11 },
      { row: 0, column: 1, tile: 12 },
      { row: 1, column: 0, tile: 21 },
      { row: 1, column: 1, tile: 22 },
    ])
  })

  it('produces indices that match the copied region', () => {
    const selection = { anchorRow: 1, anchorColumn: 1, focusRow: 1, focusColumn: 2 }

    expect(tileMapSelectionCellIndices(selection, 4)).toEqual([5, 6])
  })
})
