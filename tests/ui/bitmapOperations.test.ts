import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  createBitmapWriteCommands,
  cropBitmapBuffer,
  normalizeBitmapRect,
  readBitmapBuffer,
  transformBitmapBuffer,
} from '../../src/ui/bitmap/bitmapOperations'

const config = {
  screenId: 'screen-0',
  firstRow: 0,
  lastRow: 0,
  firstColumn: 0,
  lastColumn: 1,
}

describe('bitmap editor operations', () => {
  it('normalizes inclusive pixel selections and crops the open-state buffer', () => {
    expect(normalizeBitmapRect({ x: 5, y: 3 }, { x: 2, y: 1 })).toEqual({
      x: 2,
      y: 1,
      width: 4,
      height: 3,
    })
    expect(cropBitmapBuffer(
      { width: 4, height: 2, bits: [0, 1, 0, 1, 1, 0, 1, 0] },
      { x: 1, y: 0, width: 2, height: 2 },
    )).toEqual({ width: 2, height: 2, bits: [1, 0, 0, 1] })
  })

  it('reads physical character bits across observed screen cells', () => {
    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.screens[0]!.characterRam = [0, 1]
    project.characters[0]!.rows[0] = 0b10000001
    project.characters[1]!.rows[0] = 0b01000000

    expect(readBitmapBuffer(
      project,
      project.screens[0]!,
      config,
      { x: 6, y: 0, width: 4, height: 1 },
    )).toEqual({ width: 4, height: 1, bits: [0, 1, 0, 1] })
  })

  it('writes clipped pixels back as shared character commands', () => {
    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.characters[0]!.rows.fill(0)
    project.characters[1]!.rows.fill(0)
    project.screens[0]!.characterRam = [0, 1]

    const commands = createBitmapWriteCommands(
      project,
      project.screens[0]!,
      config,
      { x: 7, y: 0 },
      { width: 3, height: 1, bits: [1, 1, 1] },
    )

    expect(commands).toEqual([
      {
        type: 'character/replace-bitmap',
        characterIndex: 0,
        rows: [1, 0, 0, 0, 0, 0, 0, 0],
      },
      {
        type: 'character/replace-bitmap',
        characterIndex: 1,
        rows: [0b11000000, 0, 0, 0, 0, 0, 0, 0],
      },
    ])
  })

  it('ports clear, invert, flips, and wrapping shifts', () => {
    const buffer = { width: 4, height: 2, bits: [1, 0, 0, 0, 0, 1, 1, 0] }
    expect(transformBitmapBuffer(buffer, 'clear').bits).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0,
    ])
    expect(transformBitmapBuffer(buffer, 'invert').bits).toEqual([
      0, 1, 1, 1, 1, 0, 0, 1,
    ])
    expect(transformBitmapBuffer(buffer, 'flip-horizontal').bits).toEqual([
      0, 0, 0, 1, 0, 1, 1, 0,
    ])
    expect(transformBitmapBuffer(buffer, 'flip-horizontal-multicolour').bits).toEqual([
      0, 0, 1, 0, 1, 0, 0, 1,
    ])
    expect(transformBitmapBuffer(buffer, 'flip-vertical').bits).toEqual([
      0, 1, 1, 0, 1, 0, 0, 0,
    ])
    expect(transformBitmapBuffer(buffer, 'shift-up').bits).toEqual([
      0, 1, 1, 0, 1, 0, 0, 0,
    ])
    expect(transformBitmapBuffer(buffer, 'shift-left').bits).toEqual([
      0, 0, 0, 1, 1, 1, 0, 0,
    ])
    expect(transformBitmapBuffer(buffer, 'shift-right').bits).toEqual([
      0, 1, 0, 0, 0, 0, 1, 1,
    ])
    expect(() => transformBitmapBuffer(
      { width: 3, height: 1, bits: [1, 0, 0] },
      'flip-horizontal-multicolour',
    )).toThrow('even')
  })

  it('rotates square selections in both directions', () => {
    const buffer = { width: 2, height: 2, bits: [1, 0, 0, 0] }
    expect(transformBitmapBuffer(buffer, 'rotate-clockwise').bits).toEqual([
      0, 1, 0, 0,
    ])
    expect(transformBitmapBuffer(buffer, 'rotate-counterclockwise').bits).toEqual([
      0, 0, 1, 0,
    ])
    expect(() => transformBitmapBuffer(
      { width: 2, height: 1, bits: [1, 0] },
      'rotate-clockwise',
    )).toThrow('square')
  })
})
