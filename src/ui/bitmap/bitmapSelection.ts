import type { NormalizedScreenSelection } from '../screen/selection'

export interface BitmapEditorConfig {
  readonly screenId: string
  readonly firstRow: number
  readonly lastRow: number
  readonly firstColumn: number
  readonly lastColumn: number
}

export function createBitmapEditorConfig(
  screenId: string,
  bounds: NormalizedScreenSelection,
): BitmapEditorConfig {
  return {
    screenId,
    firstRow: bounds.firstRow,
    lastRow: bounds.lastRow,
    firstColumn: bounds.firstColumn,
    lastColumn: bounds.lastColumn,
  }
}

function integer(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0
}

export function parseBitmapEditorConfig(value: unknown): BitmapEditorConfig | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined
  }
  const config = value as Record<string, unknown>
  if (
    typeof config.screenId !== 'string' ||
    !integer(config.firstRow) ||
    !integer(config.lastRow) ||
    !integer(config.firstColumn) ||
    !integer(config.lastColumn) ||
    config.firstRow > config.lastRow ||
    config.firstColumn > config.lastColumn
  ) {
    return undefined
  }
  return {
    screenId: config.screenId,
    firstRow: config.firstRow,
    lastRow: config.lastRow,
    firstColumn: config.firstColumn,
    lastColumn: config.lastColumn,
  }
}
