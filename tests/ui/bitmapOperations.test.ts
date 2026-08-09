import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  createBitmapWriteCommands,
  createBitmapFillBuffer,
  bitmapSelectionIsMulticolour,
  createBitmapDropCommands,
  dragBitmapRectToPoint,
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

  it('bounds selection dragging and moves or copies its pixels', () => {
    expect(dragBitmapRectToPoint(
      { x: 2, y: 1, width: 3, height: 2 },
      { x: 3, y: 1 },
      { x: 20, y: 20 },
      8,
      8,
    )).toEqual({ x: 5, y: 6, width: 3, height: 2 })

    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.screens[0]!.characterRam = [0, 1]
    project.characters[0]!.rows.fill(0)
    project.characters[1]!.rows.fill(0)
    project.characters[0]!.rows[0] = 0b11000000
    const source = { x: 0, y: 0, width: 2, height: 1 }
    const destination = { ...source, x: 8 }

    const move = createBitmapDropCommands(
      project, project.screens[0]!, config, source, destination, false,
    )
    expect(move.map((command) => command.rows[0])).toEqual([0, 0b11000000])

    const copy = createBitmapDropCommands(
      project, project.screens[0]!, config, source, destination, true,
    )
    expect(copy.map((command) => command.rows[0])).toEqual([0b11000000])
  })

  it('fills hires and multicolour cells with the selected VIC source', () => {
    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.screens[0]!.characterRam = [0, 1]
    project.screens[0]!.colourRam = [1, 9]

    expect(createBitmapFillBuffer(
      project,
      project.screens[0]!,
      config,
      { x: 0, y: 0, width: 16, height: 1 },
      'auxiliary',
    ).bits).toEqual([
      1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1, 1, 1, 1, 1, 1,
    ])

    expect(createBitmapFillBuffer(
      project,
      project.screens[0]!,
      config,
      { x: 0, y: 0, width: 16, height: 1 },
      'border',
    ).bits).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0,
      0, 1, 0, 1, 0, 1, 0, 1,
    ])
  })

  it('treats a pixel selection as multicolour only when every touched cell is MC', () => {
    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.screens[0]!.colourRam = [9, 9]
    expect(bitmapSelectionIsMulticolour(project, project.screens[0]!, config)).toBe(true)

    project.screens[0]!.colourRam[1] = 1
    expect(bitmapSelectionIsMulticolour(project, project.screens[0]!, config)).toBe(false)
    expect(bitmapSelectionIsMulticolour(
      project,
      project.screens[0]!,
      config,
      { x: 0, y: 0, width: 8, height: 1 },
    )).toBe(true)
    expect(bitmapSelectionIsMulticolour(
      project,
      project.screens[0]!,
      config,
      { x: 8, y: 0, width: 8, height: 1 },
    )).toBe(false)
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
