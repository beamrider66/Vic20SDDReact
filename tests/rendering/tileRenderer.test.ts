import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { drawTileMapViewport } from '../../src/rendering'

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
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    stroke: () => undefined,
    fillRect: () => undefined,
  } as unknown as CanvasRenderingContext2D
  return { context, rendered: () => rendered }
}

function pixelAt(image: ImageData, x: number, y: number): number[] {
  const index = (y * image.width + x) * 4
  return Array.from(image.data.slice(index, index + 4))
}

function tileProject(): ReturnType<typeof createDefaultProject> {
  const project = createDefaultProject({
    tileCharRows: 1,
    tileCharCols: 1,
    tileMapRows: 1,
    tileMapCols: 1,
  })
  // A single tile referencing character 0. The top row's second bit is set,
  // which decodes to different pixel colours in hires vs multicolour mode.
  project.characters[0]!.rows[0] = 0b01000000
  project.tileSet.tiles = [{ charCells: [0] }]
  project.tileMap.cells = [0]
  return project
}

describe('tile map renderer', () => {
  it('decodes the same tile differently in hires and multicolour modes', () => {
    const project = tileProject()
    const viewport = { column: 0, row: 0, columns: 1, rows: 1 }
    const options = {
      showCharGrid: false,
      showTileGrid: false,
      selectedCellIndices: new Set<number>(),
      focusedTileIndex: 0,
    }

    // The tile content starts at (1,1) because of the 1px cell padding.
    const hires = createContextRecorder()
    drawTileMapViewport(hires.context, project, viewport, {
      ...options,
      characterMode: 'hires',
    })
    const multicolour = createContextRecorder()
    drawTileMapViewport(multicolour.context, project, viewport, {
      ...options,
      characterMode: 'multicolour',
    })

    const hiresImage = hires.rendered()!
    const mcImage = multicolour.rendered()!

    // Multicolour: each logical column is two physical pixels wide, so every
    // pair (0,1), (2,3), (4,5), (6,7) of tile-local pixels must share a
    // colour. Tile content starts at x=1 because of the 1px cell padding.
    for (let pair = 0; pair < 4; pair += 1) {
      const left = pixelAt(mcImage, 1 + pair * 2, 1)
      const right = pixelAt(mcImage, 2 + pair * 2, 1)
      expect(left).toEqual(right)
    }

    // Row value 0b01000000: the first bit pair is 0b01 (border colour) and
    // the remaining pairs are 0b00 (background), so the first pair must
    // differ from the others.
    expect(pixelAt(mcImage, 1, 1)).not.toEqual(pixelAt(mcImage, 3, 1))

    // Hires: the second bit maps to the second pixel as the character
    // colour, so that pixel differs from the background at the first pixel.
    const hiresLeft = pixelAt(hiresImage, 1, 1)
    const hiresOn = pixelAt(hiresImage, 2, 1)
    expect(hiresLeft).not.toEqual(hiresOn)

    // The two modes must not produce identical output for the same tile:
    // multicolour paints the first pair with the border colour while hires
    // leaves the first pixel as background.
    expect(hiresLeft).not.toEqual(pixelAt(mcImage, 1, 1))
  })

  it('renders the background colour for empty tile pixels', () => {
    const project = tileProject()
    project.characters[0]!.rows[0] = 0b00000000
    const recorder = createContextRecorder()

    drawTileMapViewport(recorder.context, project, {
      column: 0,
      row: 0,
      columns: 1,
      rows: 1,
    }, {
      showCharGrid: false,
      showTileGrid: false,
      selectedCellIndices: new Set<number>(),
      focusedTileIndex: 0,
      characterMode: 'hires',
    })

    // An all-zero character row renders entirely as the background colour.
    const left = pixelAt(recorder.rendered()!, 1, 1)
    const right = pixelAt(recorder.rendered()!, 2, 1)
    expect(left).toEqual(right)
  })
})
