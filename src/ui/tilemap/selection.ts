export interface TileMapSelection {
  readonly anchorRow: number
  readonly anchorColumn: number
  readonly focusRow: number
  readonly focusColumn: number
}

export interface TileMapClipboardCell {
  readonly row: number
  readonly column: number
  readonly tile: number
}

export interface TileMapClipboard {
  readonly cells: readonly TileMapClipboardCell[]
  readonly width: number
  readonly height: number
}

export function normalizeTileMapSelection(
  selection: TileMapSelection,
): {
  readonly firstRow: number
  readonly lastRow: number
  readonly firstColumn: number
  readonly lastColumn: number
} {
  return {
    firstRow: Math.min(selection.anchorRow, selection.focusRow),
    lastRow: Math.max(selection.anchorRow, selection.focusRow),
    firstColumn: Math.min(selection.anchorColumn, selection.focusColumn),
    lastColumn: Math.max(selection.anchorColumn, selection.focusColumn),
  }
}

/**
 * Clamp a selection to the map bounds so Fill/Clear/Paste never submit
 * out-of-range cell commands. A selection that extends past a (possibly
 * shrunk) map is pulled back to the last valid cell; an absent selection
 * yields undefined.
 */
export function clampTileMapSelection(
  selection: TileMapSelection | undefined,
  mapRows: number,
  mapCols: number,
): TileMapSelection | undefined {
  if (selection === undefined) {
    return undefined
  }
  const lastRow = mapRows - 1
  const lastColumn = mapCols - 1
  const clamped: TileMapSelection = {
    anchorRow: Math.min(selection.anchorRow, lastRow),
    anchorColumn: Math.min(selection.anchorColumn, lastColumn),
    focusRow: Math.min(selection.focusRow, lastRow),
    focusColumn: Math.min(selection.focusColumn, lastColumn),
  }
  const bounds = normalizeTileMapSelection(clamped)
  if (bounds.firstRow > bounds.lastRow || bounds.firstColumn > bounds.lastColumn) {
    return undefined
  }
  return clamped
}

export function tileMapSelectionCellIndices(
  selection: TileMapSelection,
  mapCols: number,
): number[] {
  const bounds = normalizeTileMapSelection(selection)
  const indices: number[] = []
  for (let row = bounds.firstRow; row <= bounds.lastRow; row += 1) {
    for (let column = bounds.firstColumn; column <= bounds.lastColumn; column += 1) {
      indices.push(row * mapCols + column)
    }
  }
  return indices
}

export function tileMapSelectionContainsCell(
  selection: TileMapSelection,
  row: number,
  column: number,
): boolean {
  const bounds = normalizeTileMapSelection(selection)
  return (
    row >= bounds.firstRow &&
    row <= bounds.lastRow &&
    column >= bounds.firstColumn &&
    column <= bounds.lastColumn
  )
}

export function describeTileMapSelection(selection: TileMapSelection): string {
  const bounds = normalizeTileMapSelection(selection)
  const width = bounds.lastColumn - bounds.firstColumn + 1
  const height = bounds.lastRow - bounds.firstRow + 1
  return `${width}×${height} at (${bounds.firstColumn + 1}, ${bounds.firstRow + 1})`
}

export function copyTileMapSelection(
  selection: TileMapSelection,
  cells: readonly number[],
  mapCols: number,
): TileMapClipboard {
  const bounds = normalizeTileMapSelection(selection)
  const copied: TileMapClipboardCell[] = []
  for (let row = bounds.firstRow; row <= bounds.lastRow; row += 1) {
    for (let column = bounds.firstColumn; column <= bounds.lastColumn; column += 1) {
      copied.push({
        row: row - bounds.firstRow,
        column: column - bounds.firstColumn,
        tile: cells[row * mapCols + column] ?? 0,
      })
    }
  }
  return {
    cells: copied,
    width: bounds.lastColumn - bounds.firstColumn + 1,
    height: bounds.lastRow - bounds.firstRow + 1,
  }
}
