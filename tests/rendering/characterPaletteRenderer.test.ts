import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  characterAtPalettePoint,
  characterPaletteSize,
  drawCharacterPalette,
} from '../../src/rendering'
import { VIC20_HARDWARE_PROFILE } from '../../src/hardware/vic20'

function createContextRecorder() {
  let rendered: ImageData | undefined
  const context = {
    imageSmoothingEnabled: true,
    strokeStyle: '#000000',
    lineWidth: 1,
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
    strokeRect: () => undefined,
  } as unknown as CanvasRenderingContext2D
  return { context, rendered: () => rendered }
}

function pixelAt(image: ImageData, x: number, y: number): number[] {
  const index = (y * image.width + x) * 4
  return Array.from(image.data.slice(index, index + 4))
}

describe('character palette renderer', () => {
  it('maps palette points to character indices', () => {
    const size = characterPaletteSize(256, 8, 8)
    expect(size).toMatchObject({ width: 160, height: 160, rows: 16 })
    expect(characterAtPalettePoint(11, 1, 256, 8, 8)).toBe(1)
    expect(characterAtPalettePoint(159, 159, 256, 8, 8)).toBe(255)
    expect(characterAtPalettePoint(160, 160, 256, 8, 8)).toBeUndefined()
  })

  it('renders character bytes using the shared preview attributes', () => {
    const project = createDefaultProject()
    project.characters[0]!.rows[0] = 0b10000000
    const recorder = createContextRecorder()

    drawCharacterPalette(recorder.context, project, {
      mode: 'hires',
      characterColour: 6,
      selectedIndex: 0,
    })

    expect(pixelAt(recorder.rendered()!, 1, 1)).toEqual([26, 52, 255, 255])
  })

  it('renders default ROM glyphs with a contrasting preview colour', () => {
    const project = createDefaultProject()
    const recorder = createContextRecorder()

    drawCharacterPalette(recorder.context, project, {
      mode: 'hires',
      characterColour: VIC20_HARDWARE_PROFILE.character.initialForeground,
      selectedIndex: 1,
    })

    const image = recorder.rendered()!
    expect(pixelAt(image, 11, 1)).toEqual([255, 255, 255, 255])
    expect(pixelAt(image, 14, 1)).toEqual([26, 52, 255, 255])
  })
})
