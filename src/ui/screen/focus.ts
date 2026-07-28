export interface ScreenCellFocusIdentity {
  readonly documentEpoch: number
  readonly screenId: string
  readonly cellIndex: number
  readonly character: number
  readonly colourCell: number
}

export function sameScreenCellFocus(
  current: ScreenCellFocusIdentity | undefined,
  next: ScreenCellFocusIdentity,
): boolean {
  return current !== undefined &&
    current.documentEpoch === next.documentEpoch &&
    current.screenId === next.screenId &&
    current.cellIndex === next.cellIndex &&
    current.character === next.character &&
    current.colourCell === next.colourCell
}
