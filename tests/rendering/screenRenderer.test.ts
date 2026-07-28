import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  clampScreenViewport,
  drawScreenViewport,
  fitScreenViewportToLogicalScreen,
  screenCellAtCanvasPoint,
} from '../../src/rendering'

function createContextRecorder() {
  let rendered: ImageData | undefined
  const context = {
    imageSmoothingEnabled: true,
    createImageData(width: number, height: number) {
      return {
        width,
        height,
        colorSpace: 'srgb',
        data: new Uint8ClampedArray(width * height * 4),
      } as ImageData
    },
    putImageData(image: ImageData) {
      rendered = image
    },
  } as unknown as CanvasRenderingContext2D
  return { context, rendered: () => rendered }
}

function pixelAt(image: ImageData, x: number, y: number): number[] {
  const index = (y * image.width + x) * 4
  return Array.from(image.data.slice(index, index + 4))
}

describe('screen viewport renderer', () => {
  it('opens ordinary imported geometry at its full logical size', () => {
    expect(fitScreenViewportToLogicalScreen(25, 32)).toEqual({
      column: 0,
      row: 0,
      columns: 25,
      rows: 32,
    })
    expect(fitScreenViewportToLogicalScreen(256, 256)).toEqual({
      column: 0,
      row: 0,
      columns: 128,
      rows: 32,
    })
  })

  it('clamps a viewport independently from logical screen size', () => {
    expect(clampScreenViewport(
      { column: 95, row: 58, columns: 22, rows: 23 },
      100,
      60,
    )).toEqual({ column: 78, row: 37, columns: 22, rows: 23 })

    expect(clampScreenViewport(
      { column: 0, row: 0, columns: 200, rows: 200 },
      500,
      500,
    )).toEqual({ column: 0, row: 0, columns: 128, rows: 32 })
  })

  it('maps native canvas points to logical screen cells', () => {
    expect(screenCellAtCanvasPoint(
      9,
      17,
      { column: 10, row: 20, columns: 22, rows: 23 },
      8,
      8,
      100,
    )).toEqual({ column: 11, row: 22, index: 2_211 })
  })

  it('renders hires character foreground from the colour cell', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.characters[0]!.rows[0] = 0b10000000
    project.screens[0]!.characterRam[0] = 0
    project.screens[0]!.colourRam[0] = 6
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 1, rows: 1 },
    )

    expect(pixelAt(recorder.rendered()!, 0, 0)).toEqual([26, 52, 255, 255])
  })

  it('renders with the palette saved on the project target', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.target.paletteId = 'vice'
    project.characters[0]!.rows[0] = 0b10000000
    project.screens[0]!.characterRam[0] = 0
    project.screens[0]!.colourRam[0] = 2
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 1, rows: 1 },
    )

    expect(pixelAt(recorder.rendered()!, 0, 0)).toEqual([240, 0, 0, 255])
  })

  it('renders multicolour selectors at double width', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.registers.auxiliary = 10
    project.characters[0]!.rows[0] = 0b11000000
    project.screens[0]!.characterRam[0] = 0
    project.screens[0]!.colourRam[0] = 0b1001
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 1, rows: 1 },
    )

    const image = recorder.rendered()!
    expect(pixelAt(image, 0, 0)).toEqual([231, 146, 147, 255])
    expect(pixelAt(image, 1, 0)).toEqual([231, 146, 147, 255])
  })

  it('previews a painted cell without changing the project', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.characters[0]!.rows[0] = 0
    project.characters[1]!.rows[0] = 0b10000000
    project.screens[0]!.characterRam[0] = 0
    project.screens[0]!.colourRam[0] = 1
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 1, rows: 1 },
      'normal',
      new Map([[0, {
        character: 1,
        characterColour: 6,
        multicolour: false,
      }]]),
    )

    expect(pixelAt(recorder.rendered()!, 0, 0)).toEqual([26, 52, 255, 255])
    expect(project.screens[0]!.characterRam[0]).toBe(0)
    expect(project.screens[0]!.colourRam[0]).toBe(1)
  })

  it('previews shared character-row changes for the bitmap editor', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.characters[0]!.rows[0] = 0
    project.screens[0]!.characterRam[0] = 0
    project.screens[0]!.colourRam[0] = 6
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 1, rows: 1 },
      'normal',
      undefined,
      new Map([[0, [0b10000000, 0, 0, 0, 0, 0, 0, 0]]]),
    )

    expect(pixelAt(recorder.rendered()!, 0, 0)).toEqual([26, 52, 255, 255])
    expect(project.characters[0]!.rows[0]).toBe(0)
  })

  it('renders the legacy colour map as solid cell foreground colours', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.characters[0]!.rows.fill(0)
    project.screens[0]!.characterRam[0] = 0
    project.screens[0]!.colourRam[0] = 6
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 1, rows: 1 },
      'colour-map',
    )

    const image = recorder.rendered()!
    expect(pixelAt(image, 0, 0)).toEqual([26, 52, 255, 255])
    expect(pixelAt(image, 7, 7)).toEqual([26, 52, 255, 255])
  })

  it('renders a crossed box only for multicolour cells in MC-state view', () => {
    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.screens[0]!.colourRam[0] = 1
    project.screens[0]!.colourRam[1] = 9
    const recorder = createContextRecorder()

    drawScreenViewport(
      recorder.context,
      project,
      0,
      { column: 0, row: 0, columns: 2, rows: 1 },
      'mc-state',
    )

    const image = recorder.rendered()!
    expect(pixelAt(image, 3, 3)).toEqual([0, 0, 0, 255])
    expect(pixelAt(image, 8, 0)).toEqual([0, 0, 0, 255])
    expect(pixelAt(image, 9, 1)).toEqual([255, 255, 255, 255])
    expect(pixelAt(image, 10, 2)).toEqual([255, 255, 255, 255])
    expect(pixelAt(image, 12, 2)).toEqual([0, 0, 0, 255])
    expect(pixelAt(image, 13, 5)).toEqual([255, 255, 255, 255])
    expect(pixelAt(image, 14, 6)).toEqual([255, 255, 255, 255])
    expect(pixelAt(image, 15, 7)).toEqual([0, 0, 0, 255])
  })
})
