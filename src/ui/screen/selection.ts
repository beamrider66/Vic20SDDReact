export interface ScreenSelection {
  readonly anchorRow: number
  readonly anchorColumn: number
  readonly focusRow: number
  readonly focusColumn: number
}

export interface NormalizedScreenSelection {
  readonly firstRow: number
  readonly lastRow: number
  readonly firstColumn: number
  readonly lastColumn: number
  readonly rowCount: number
  readonly columnCount: number
}

export function normalizeScreenSelection(
  selection: ScreenSelection,
): NormalizedScreenSelection {
  const firstRow = Math.min(selection.anchorRow, selection.focusRow)
  const lastRow = Math.max(selection.anchorRow, selection.focusRow)
  const firstColumn = Math.min(selection.anchorColumn, selection.focusColumn)
  const lastColumn = Math.max(selection.anchorColumn, selection.focusColumn)
  return {
    firstRow,
    lastRow,
    firstColumn,
    lastColumn,
    rowCount: lastRow - firstRow + 1,
    columnCount: lastColumn - firstColumn + 1,
  }
}

export function describeScreenSelection(selection: ScreenSelection): string {
  const bounds = normalizeScreenSelection(selection)
  const rows = bounds.firstRow === bounds.lastRow
    ? `R ${bounds.firstRow}`
    : `R ${bounds.firstRow}–${bounds.lastRow}`
  const columns = bounds.firstColumn === bounds.lastColumn
    ? `C ${bounds.firstColumn}`
    : `C ${bounds.firstColumn}–${bounds.lastColumn}`
  return `${rows} · ${columns} · ${bounds.columnCount}×${bounds.rowCount}`
}
