import { characterPixelSource } from '../domain/colour'
import type {
  CharacterMode,
  PixelColourSource,
  ProjectSnapshot,
} from '../domain/types'
import { getHardwareProfile } from '../hardware'
import {
  fillPixelBuffer,
  parseHexColour,
  writePixel,
  type RgbColour,
} from './pixelBuffer'
import { characterPreviewSourceColours } from './characterPreviewColours'

export const TILE_MAP_CELL_PADDING = 1

export interface TilePixelSize {
  readonly width: number
  readonly height: number
}

export interface TileMapViewport {
  readonly column: number
  readonly row: number
  readonly columns: number
  readonly rows: number
}

export interface TileMapRenderOptions {
  readonly showCharGrid: boolean
  readonly showTileGrid: boolean
  readonly selectedCellIndices: ReadonlySet<number>
  readonly focusedTileIndex: number
  /**
   * Preview mode for tile characters. The ported model does not store a
   * per-tile-character multicolour flag (the original's ambient character
   * attributes were dropped), so the preview mode is a global policy chosen by
   * the user. Defaults to hires.
   */
  readonly characterMode?: CharacterMode
  /**
   * Cells that have been painted in the current (uncommitted) stroke. When a
   * cell index is present, its mapped tile index is rendered in place of the
   * committed value, giving live feedback before the batch is committed.
   */
  readonly previewCells?: ReadonlyMap<number, number>
}

/**
 * The pixel size of a single tile: charCols characters wide and charRows
 * characters tall, each character being 8 x characterHeight pixels.
 */
export function tilePixelSize(project: ProjectSnapshot): TilePixelSize {
  const hardware = getHardwareProfile(project.target.hardware)
  const { charRows, charCols } = project.tileSet
  return {
    width: charCols * hardware.character.width,
    height: charRows * project.target.characterHeight,
  }
}

/**
 * Maximum number of pixels a single tile-map viewport may render. At the
 * permitted maximum (255×255 map, 8×8 characters, 16-pixel height) the full
 * map would need ~2 GiB of image buffer, so large maps are rendered through a
 * bounded viewport instead. 4096×4096 keeps the ImageData allocation around
 * 67 MiB, comfortably within browser canvas limits.
 */
export const MAX_TILE_MAP_VIEWPORT_PIXELS = 4_096 * 4_096

/**
 * Maximum pixels a single canvas axis may span. Browsers cap individual canvas
 * width and height (commonly around 4096–8192 px) independently of total area,
 * so a legal but extreme map (e.g. 255×1 or 1×255) must be bounded per axis as
 * well as by total pixel count.
 */
export const MAX_TILE_MAP_VIEWPORT_AXIS_PIXELS = 4_096

/**
 * The largest viewport that fits the whole map within the per-axis and total
 * pixel budgets. Returns the full map when it already fits.
 */
export function fitTileMapViewport(
  mapCols: number,
  mapRows: number,
  cellWidth: number,
  cellHeight: number,
): TileMapViewport {
  // Per-axis caps so narrow or tall maps cannot exceed canvas dimension limits.
  const maxColumns = Math.max(
    1,
    Math.floor(MAX_TILE_MAP_VIEWPORT_AXIS_PIXELS / cellWidth),
  )
  const maxRows = Math.max(
    1,
    Math.floor(MAX_TILE_MAP_VIEWPORT_AXIS_PIXELS / cellHeight),
  )
  let columns = Math.min(mapCols, maxColumns)
  let rows = Math.min(mapRows, maxRows)

  // The per-axis caps already bound the total to MAX_TILE_MAP_VIEWPORT_PIXELS,
  // but keep a guard so the budget is never exceeded after flooring.
  while (
    columns * cellWidth * rows * cellHeight > MAX_TILE_MAP_VIEWPORT_PIXELS &&
    (columns > 1 || rows > 1)
  ) {
    if (columns >= rows) {
      columns -= 1
    } else {
      rows -= 1
    }
  }

  return { column: 0, row: 0, columns, rows }
}

/**
 * Clamp a requested viewport to the map bounds and the pixel budget. The
 * viewport can never render more pixels than {@link MAX_TILE_MAP_VIEWPORT_PIXELS}.
 */
export function clampTileMapViewport(
  viewport: TileMapViewport,
  mapCols: number,
  mapRows: number,
  cellWidth: number,
  cellHeight: number,
): TileMapViewport {
  const fitted = fitTileMapViewport(mapCols, mapRows, cellWidth, cellHeight)
  const columns = Math.max(
    1,
    Math.min(Math.trunc(viewport.columns), mapCols, fitted.columns),
  )
  const rows = Math.max(
    1,
    Math.min(Math.trunc(viewport.rows), mapRows, fitted.rows),
  )
  return {
    column: Math.max(0, Math.min(Math.trunc(viewport.column), mapCols - columns)),
    row: Math.max(0, Math.min(Math.trunc(viewport.row), mapRows - rows)),
    columns,
    rows,
  }
}

function sourceColoursFor(
  project: ProjectSnapshot,
): Readonly<Record<PixelColourSource, RgbColour>> {
  return Object.fromEntries(
    Object.entries(characterPreviewSourceColours(project, undefined)).map(
      ([source, colour]) => [source, parseHexColour(colour)],
    ),
  ) as Readonly<Record<PixelColourSource, RgbColour>>
}

/**
 * Draw a single tile (a grid of characters) into the image buffer at the given
 * pixel origin. The tile's character indices are resolved against the project
 * character set.
 */
function drawTileInto(
  data: Uint8ClampedArray,
  canvasWidth: number,
  project: ProjectSnapshot,
  tileIndex: number,
  originX: number,
  originY: number,
  sourceColours: Readonly<Record<PixelColourSource, RgbColour>>,
  mode: CharacterMode,
): void {
  const hardware = getHardwareProfile(project.target.hardware)
  const { charRows, charCols } = project.tileSet
  const characterHeight = project.target.characterHeight
  const tile = project.tileSet.tiles[tileIndex] ?? project.tileSet.tiles[0]
  if (tile === undefined) {
    return
  }

  for (let charRow = 0; charRow < charRows; charRow += 1) {
    for (let charCol = 0; charCol < charCols; charCol += 1) {
      const characterIndex = tile.charCells[charRow * charCols + charCol] ?? 0
      const character = project.characters[characterIndex]
      if (character === undefined) {
        continue
      }
      const cellX = originX + charCol * hardware.character.width
      const cellY = originY + charRow * characterHeight
      // Multicolour characters have four logical columns, each rendered two
      // physical pixels wide; hires has eight one-pixel columns.
      const pixelColumns = mode === 'multicolour' ? hardware.character.width / 2 : hardware.character.width
      const pixelWidth = mode === 'multicolour' ? 2 : 1
      character.rows.forEach((rowValue, row) => {
        for (let pixelColumn = 0; pixelColumn < pixelColumns; pixelColumn += 1) {
          const source = characterPixelSource(hardware, rowValue, pixelColumn, mode)
          writePixel(
            data,
            canvasWidth,
            cellX + pixelColumn * pixelWidth,
            cellY + row,
            pixelWidth,
            sourceColours[source],
          )
        }
      })
    }
  }
}

/**
 * Render a viewport of the tile map into the canvas. Returns the pixel size of
 * the rendered region.
 */
export function drawTileMapViewport(
  context: CanvasRenderingContext2D,
  project: ProjectSnapshot,
  viewport: TileMapViewport,
  options: TileMapRenderOptions,
): TilePixelSize {
  const tileSize = tilePixelSize(project)
  const cellWidth = tileSize.width + TILE_MAP_CELL_PADDING * 2
  const cellHeight = tileSize.height + TILE_MAP_CELL_PADDING * 2
  const width = viewport.columns * cellWidth
  const height = viewport.rows * cellHeight
  const image = context.createImageData(width, height)
  fillPixelBuffer(image.data, parseHexColour('#171b24'))
  const sourceColours = sourceColoursFor(project)

  for (let row = 0; row < viewport.rows; row += 1) {
    for (let column = 0; column < viewport.columns; column += 1) {
      const mapRow = viewport.row + row
      const mapColumn = viewport.column + column
      if (mapRow >= project.tileMap.rows || mapColumn >= project.tileMap.cols) {
        continue
      }
      const cellIndex = mapRow * project.tileMap.cols + mapColumn
      const tileIndex =
        options.previewCells?.get(cellIndex) ??
        project.tileMap.cells[cellIndex] ??
        0
      const originX = column * cellWidth + TILE_MAP_CELL_PADDING
      const originY = row * cellHeight + TILE_MAP_CELL_PADDING
      drawTileInto(
        image.data,
        width,
        project,
        tileIndex,
        originX,
        originY,
        sourceColours,
        options.characterMode ?? 'hires',
      )
    }
  }

  context.imageSmoothingEnabled = false
  context.putImageData(image, 0, 0)

  if (options.showTileGrid) {
    context.strokeStyle = '#3a4150'
    context.lineWidth = 1
    for (let row = 0; row <= viewport.rows; row += 1) {
      context.beginPath()
      context.moveTo(0, row * cellHeight + 0.5)
      context.lineTo(width, row * cellHeight + 0.5)
      context.stroke()
    }
    for (let column = 0; column <= viewport.columns; column += 1) {
      context.beginPath()
      context.moveTo(column * cellWidth + 0.5, 0)
      context.lineTo(column * cellWidth + 0.5, height)
      context.stroke()
    }
  }

  if (options.showCharGrid) {
    const hardware = getHardwareProfile(project.target.hardware)
    const characterHeight = project.target.characterHeight
    const { charRows, charCols } = project.tileSet
    context.strokeStyle = 'rgba(120, 130, 150, 0.5)'
    context.lineWidth = 1
    for (let row = 0; row < viewport.rows; row += 1) {
      for (let column = 0; column < viewport.columns; column += 1) {
        const mapRow = viewport.row + row
        const mapColumn = viewport.column + column
        if (mapRow >= project.tileMap.rows || mapColumn >= project.tileMap.cols) {
          continue
        }
        const originX = column * cellWidth + TILE_MAP_CELL_PADDING
        const originY = row * cellHeight + TILE_MAP_CELL_PADDING
        for (let charCol = 1; charCol < charCols; charCol += 1) {
          const x = originX + charCol * hardware.character.width + 0.5
          context.beginPath()
          context.moveTo(x, originY)
          context.lineTo(x, originY + charRows * characterHeight)
          context.stroke()
        }
        for (let charRow = 1; charRow < charRows; charRow += 1) {
          const y = originY + charRow * characterHeight + 0.5
          context.beginPath()
          context.moveTo(originX, y)
          context.lineTo(originX + charCols * hardware.character.width, y)
          context.stroke()
        }
      }
    }
  }

  options.selectedCellIndices.forEach((cellIndex) => {
    const mapRow = Math.floor(cellIndex / project.tileMap.cols)
    const mapColumn = cellIndex % project.tileMap.cols
    const viewportRow = mapRow - viewport.row
    const viewportColumn = mapColumn - viewport.column
    if (
      viewportRow < 0 ||
      viewportColumn < 0 ||
      viewportRow >= viewport.rows ||
      viewportColumn >= viewport.columns
    ) {
      return
    }
    context.fillStyle = 'rgba(80, 160, 255, 0.28)'
    context.fillRect(
      viewportColumn * cellWidth,
      viewportRow * cellHeight,
      cellWidth,
      cellHeight,
    )
    context.strokeStyle = '#5aa2ff'
    context.lineWidth = 1
    context.strokeRect(
      viewportColumn * cellWidth + 0.5,
      viewportRow * cellHeight + 0.5,
      cellWidth - 1,
      cellHeight - 1,
    )
  })

  return tileSize
}

/**
 * Render a single tile to a fresh canvas at its natural pixel size and return
 * it. Used for the tile palette thumbnails and the focused-tile preview. Callers
 * scale the returned canvas with CSS (`image-rendering: pixelated`).
 */
export function renderTileToCanvas(
  project: ProjectSnapshot,
  tileIndex: number,
  mode: CharacterMode = 'hires',
): HTMLCanvasElement {
  const tileSize = tilePixelSize(project)
  const canvas = document.createElement('canvas')
  canvas.width = tileSize.width
  canvas.height = tileSize.height
  const context = canvas.getContext('2d')
  if (context === null) {
    return canvas
  }
  const image = context.createImageData(tileSize.width, tileSize.height)
  fillPixelBuffer(image.data, parseHexColour('#171b24'))
  drawTileInto(
    image.data,
    tileSize.width,
    project,
    tileIndex,
    0,
    0,
    sourceColoursFor(project),
    mode,
  )
  context.imageSmoothingEnabled = false
  context.putImageData(image, 0, 0)
  return canvas
}
