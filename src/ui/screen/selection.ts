import { decodeColourCell } from '../../domain/colour'
import type { HardwareProfile } from '../../hardware'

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

export const MIXED_SELECTION_VALUE = 'mixed' as const

export interface ScreenSelectionColourSummary {
  readonly characterColour: number | typeof MIXED_SELECTION_VALUE
  readonly multicolour: boolean | typeof MIXED_SELECTION_VALUE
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

export function describeScreenSelection(
  selection: ScreenSelection,
  focusCharacter?: number,
): string {
  const bounds = normalizeScreenSelection(selection)
  const rows = bounds.firstRow === bounds.lastRow
    ? `R ${bounds.firstRow}`
    : `R ${bounds.firstRow}–${bounds.lastRow}`
  const columns = bounds.firstColumn === bounds.lastColumn
    ? `C ${bounds.firstColumn}`
    : `C ${bounds.firstColumn}–${bounds.lastColumn}`
  const range = `${rows} · ${columns} · ${bounds.columnCount}×${bounds.rowCount}`
  return focusCharacter === undefined ? range : `${range} [${focusCharacter}]`
}

export function screenSelectionCellIndices(
  selection: ScreenSelection,
  screenColumns: number,
): readonly number[] {
  const bounds = normalizeScreenSelection(selection)
  const indices: number[] = []
  for (let row = bounds.firstRow; row <= bounds.lastRow; row += 1) {
    for (
      let column = bounds.firstColumn;
      column <= bounds.lastColumn;
      column += 1
    ) {
      indices.push(row * screenColumns + column)
    }
  }
  return indices
}

export function screenSelectionContainsCell(
  selection: ScreenSelection,
  row: number,
  column: number,
): boolean {
  const bounds = normalizeScreenSelection(selection)
  return row >= bounds.firstRow &&
    row <= bounds.lastRow &&
    column >= bounds.firstColumn &&
    column <= bounds.lastColumn
}

export function dragScreenSelectionToPointer(
  selection: ScreenSelection,
  grabbedRow: number,
  grabbedColumn: number,
  pointerRow: number,
  pointerColumn: number,
  screenColumns: number,
  screenRows: number,
): ScreenSelection {
  const bounds = normalizeScreenSelection(selection)
  const grabbedRowOffset = grabbedRow - bounds.firstRow
  const grabbedColumnOffset = grabbedColumn - bounds.firstColumn
  const maximumFirstRow = Math.max(0, screenRows - bounds.rowCount)
  const maximumFirstColumn = Math.max(0, screenColumns - bounds.columnCount)
  const firstRow = Math.max(
    0,
    Math.min(maximumFirstRow, pointerRow - grabbedRowOffset),
  )
  const firstColumn = Math.max(
    0,
    Math.min(maximumFirstColumn, pointerColumn - grabbedColumnOffset),
  )
  const rowDelta = firstRow - bounds.firstRow
  const columnDelta = firstColumn - bounds.firstColumn
  return {
    anchorRow: selection.anchorRow + rowDelta,
    anchorColumn: selection.anchorColumn + columnDelta,
    focusRow: selection.focusRow + rowDelta,
    focusColumn: selection.focusColumn + columnDelta,
  }
}

export function summarizeScreenSelectionColours(
  hardware: HardwareProfile,
  colourRam: readonly number[],
  cellIndices: readonly number[],
): ScreenSelectionColourSummary | undefined {
  const firstIndex = cellIndices[0]
  if (firstIndex === undefined) {
    return undefined
  }
  const first = decodeColourCell(hardware, colourRam[firstIndex] ?? 0)
  let characterColour: ScreenSelectionColourSummary['characterColour'] =
    first.characterColour
  let multicolour: ScreenSelectionColourSummary['multicolour'] = first.multicolour

  for (const cellIndex of cellIndices.slice(1)) {
    const current = decodeColourCell(hardware, colourRam[cellIndex] ?? 0)
    if (current.characterColour !== first.characterColour) {
      characterColour = MIXED_SELECTION_VALUE
    }
    if (current.multicolour !== first.multicolour) {
      multicolour = MIXED_SELECTION_VALUE
    }
    if (
      characterColour === MIXED_SELECTION_VALUE &&
      multicolour === MIXED_SELECTION_VALUE
    ) {
      break
    }
  }

  return { characterColour, multicolour }
}
