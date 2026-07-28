export interface ScreenStrokePoint {
  readonly row: number
  readonly column: number
}

export interface ScreenStrokeCell extends ScreenStrokePoint {
  readonly index: number
}

export type ScreenStrokeAxis = 'horizontal' | 'vertical'

export const SCREEN_ERASE_CHARACTER = 32

export function screenStrokeCharacterForButton(
  button: number,
  selectedCharacter: number,
): number {
  return button === 2 ? SCREEN_ERASE_CHARACTER : selectedCharacter
}

export function constrainScreenStrokeTarget(
  origin: ScreenStrokePoint,
  target: ScreenStrokePoint,
  currentAxis?: ScreenStrokeAxis,
): {
  readonly target: ScreenStrokePoint
  readonly axis: ScreenStrokeAxis | undefined
} {
  const rowDistance = Math.abs(target.row - origin.row)
  const columnDistance = Math.abs(target.column - origin.column)
  const axis = currentAxis ?? (
    rowDistance === 0 && columnDistance === 0
      ? undefined
      : columnDistance >= rowDistance ? 'horizontal' : 'vertical'
  )
  if (axis === 'horizontal') {
    return {
      target: { row: origin.row, column: target.column },
      axis,
    }
  }
  if (axis === 'vertical') {
    return {
      target: { row: target.row, column: origin.column },
      axis,
    }
  }
  return { target, axis }
}

export function screenStrokeCellsBetween(
  start: ScreenStrokePoint,
  end: ScreenStrokePoint,
  screenColumns: number,
): readonly ScreenStrokeCell[] {
  let row = start.row
  let column = start.column
  const rowDistance = Math.abs(end.row - row)
  const columnDistance = Math.abs(end.column - column)
  const rowStep = row < end.row ? 1 : -1
  const columnStep = column < end.column ? 1 : -1
  let error = columnDistance - rowDistance
  const cells: ScreenStrokeCell[] = []

  while (true) {
    cells.push({ row, column, index: row * screenColumns + column })
    if (row === end.row && column === end.column) {
      return cells
    }
    const doubledError = error * 2
    if (doubledError > -rowDistance) {
      error -= rowDistance
      column += columnStep
    }
    if (doubledError < columnDistance) {
      error += columnDistance
      row += rowStep
    }
  }
}
