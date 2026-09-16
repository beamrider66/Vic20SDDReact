import { describe, expect, it } from 'vitest'
import {
  readSystemScreenClipboard,
  SCREEN_CLIPBOARD_TYPE,
  writeSystemScreenClipboard,
} from '../../src/ui/screen/systemClipboard'

function dataTransfer() {
  const entries = new Map<string, string>()
  return {
    getData: (type: string) => entries.get(type) ?? '',
    setData: (type: string, value: string) => { entries.set(type, value) },
  }
}

describe('system screen clipboard', () => {
  it('round-trips cell attributes and also supplies plain text for other applications', () => {
    const data = dataTransfer()
    const clipboard = {
      columns: 2,
      rows: 2,
      cells: [
        { character: 65, characterColour: 2, multicolour: true },
        { character: 66, characterColour: 4, multicolour: false },
        { character: 92, characterColour: 6, multicolour: true },
        { character: 255, characterColour: 1, multicolour: false },
      ],
    }
    writeSystemScreenClipboard(data, clipboard, 64)
    expect(readSystemScreenClipboard(data)).toEqual(clipboard)
    expect(data.getData('text/plain')).toBe('AB\n£ ')
  })

  it('recognizes external plain text as text rather than an internal cell selection', () => {
    const data = dataTransfer()
    data.setData('text/plain', 'From another application')
    expect(readSystemScreenClipboard(data)).toBeUndefined()
  })

  it.each([
    'not json',
    'null',
    JSON.stringify({ columns: 2, rows: 1, cells: [] }),
    JSON.stringify({ columns: -1, rows: 1, cells: [] }),
    JSON.stringify({ columns: 1, rows: 1, cells: [
      { character: 256, characterColour: 2, multicolour: false },
    ] }),
    JSON.stringify({ columns: 1, rows: 1, cells: [
      { character: 1, characterColour: 8, multicolour: false },
    ] }),
  ])('ignores malformed cell clipboard data: %s', (encoded) => {
    const data = dataTransfer()
    data.setData(SCREEN_CLIPBOARD_TYPE, encoded)
    expect(readSystemScreenClipboard(data)).toBeUndefined()
  })
})
