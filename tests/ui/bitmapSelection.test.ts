import { describe, expect, it } from 'vitest'
import {
  createBitmapEditorConfig,
  parseBitmapEditorConfig,
} from '../../src/ui/bitmap/bitmapSelection'

describe('bitmap editor selection binding', () => {
  it('stores a live screen identity and inclusive bounds', () => {
    const config = createBitmapEditorConfig('screen-2', {
      firstRow: 3,
      lastRow: 5,
      firstColumn: 7,
      lastColumn: 10,
      rowCount: 3,
      columnCount: 4,
    })

    expect(parseBitmapEditorConfig(config)).toEqual({
      screenId: 'screen-2',
      firstRow: 3,
      lastRow: 5,
      firstColumn: 7,
      lastColumn: 10,
    })
  })

  it('rejects malformed and reversed bounds', () => {
    expect(parseBitmapEditorConfig(undefined)).toBeUndefined()
    expect(parseBitmapEditorConfig({
      screenId: 'screen-0',
      firstRow: 4,
      lastRow: 2,
      firstColumn: 0,
      lastColumn: 1,
    })).toBeUndefined()
  })
})
