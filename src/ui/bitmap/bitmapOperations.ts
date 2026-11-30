import type { ReplaceCharacterBitmapCommand } from '../../domain/commands'
import { decodeColourCell, pixelSourceValue } from '../../domain/colour'
import type { PixelColourSource, ProjectSnapshot } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import type { BitmapEditorConfig } from './bitmapSelection'

export interface BitmapPoint {
  readonly x: number
  readonly y: number
}

export interface BitmapRect extends BitmapPoint {
  readonly width: number
  readonly height: number
}

export interface BitmapBuffer {
  readonly width: number
  readonly height: number
  /** Hires entries are bits; all-MC surfaces store one 0..3 selector per pixel. */
  readonly bits: readonly number[]
}

export type BitmapOperation =
  | 'clear'
  | 'invert'
  | 'flip-horizontal'
  | 'flip-horizontal-multicolour'
  | 'flip-vertical'
  | 'shift-up'
  | 'shift-down'
  | 'shift-left'
  | 'shift-right'
  | 'rotate-clockwise'
  | 'rotate-counterclockwise'

type BitmapScreen = ProjectSnapshot['screens'][number]

export function bitmapCoordinatesUseMulticolourPixels(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
): boolean {
  const hardware = getHardwareProfile(project.target.hardware)
  for (let row = config.firstRow; row <= config.lastRow; row += 1) {
    for (let column = config.firstColumn; column <= config.lastColumn; column += 1) {
      const cellIndex = row * project.target.columns + column
      if (!decodeColourCell(hardware, screen.colourRam[cellIndex] ?? 0).multicolour) {
        return false
      }
    }
  }
  return true
}

export function bitmapSurfaceSize(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
): { readonly width: number; readonly height: number } {
  const hardware = getHardwareProfile(project.target.hardware)
  const pixelColumnsPerCell = bitmapCoordinatesUseMulticolourPixels(
    project,
    screen,
    config,
  )
    ? hardware.character.width / 2
    : hardware.character.width
  return {
    width: (config.lastColumn - config.firstColumn + 1) * pixelColumnsPerCell,
    height: (config.lastRow - config.firstRow + 1) * project.target.characterHeight,
  }
}

export function bitmapSelectionIsMulticolour(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  rect?: BitmapRect,
): boolean {
  const hardware = getHardwareProfile(project.target.hardware)
  const pixelColumnsPerCell = bitmapCoordinatesUseMulticolourPixels(
    project,
    screen,
    config,
  )
    ? hardware.character.width / 2
    : hardware.character.width
  const firstColumn = config.firstColumn + Math.floor((rect?.x ?? 0) / pixelColumnsPerCell)
  const lastColumn = rect === undefined
    ? config.lastColumn
    : config.firstColumn + Math.floor(
        (rect.x + rect.width - 1) / pixelColumnsPerCell,
      )
  const firstRow = config.firstRow + Math.floor(
    (rect?.y ?? 0) / project.target.characterHeight,
  )
  const lastRow = rect === undefined
    ? config.lastRow
    : config.firstRow + Math.floor(
        (rect.y + rect.height - 1) / project.target.characterHeight,
      )
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const cellIndex = row * project.target.columns + column
      if (!decodeColourCell(hardware, screen.colourRam[cellIndex] ?? 0).multicolour) {
        return false
      }
    }
  }
  return true
}

export function normalizeBitmapRect(
  anchor: BitmapPoint,
  focus: BitmapPoint,
): BitmapRect {
  const x = Math.min(anchor.x, focus.x)
  const y = Math.min(anchor.y, focus.y)
  return {
    x,
    y,
    width: Math.abs(anchor.x - focus.x) + 1,
    height: Math.abs(anchor.y - focus.y) + 1,
  }
}

export function bitmapRectContains(
  outer: BitmapRect,
  inner: BitmapRect,
): boolean {
  return inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
}

export function bitmapRectContainsPoint(rect: BitmapRect, point: BitmapPoint): boolean {
  return point.x >= rect.x && point.y >= rect.y &&
    point.x < rect.x + rect.width && point.y < rect.y + rect.height
}

export function dragBitmapRectToPoint(
  rect: BitmapRect,
  grabbed: BitmapPoint,
  pointer: BitmapPoint,
  surfaceWidth: number,
  surfaceHeight: number,
): BitmapRect {
  const offsetX = grabbed.x - rect.x
  const offsetY = grabbed.y - rect.y
  return {
    ...rect,
    x: Math.max(0, Math.min(surfaceWidth - rect.width, pointer.x - offsetX)),
    y: Math.max(0, Math.min(surfaceHeight - rect.height, pointer.y - offsetY)),
  }
}

export function createBitmapDropCommands(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  source: BitmapRect,
  destination: BitmapRect,
  copy: boolean,
): readonly ReplaceCharacterBitmapCommand[] {
  if (source.x === destination.x && source.y === destination.y) {
    return []
  }
  const surface = bitmapSurfaceSize(project, screen, config)
  const fullRect = { x: 0, y: 0, ...surface }
  const output = readBitmapBuffer(project, screen, config, fullRect)
  const moved = cropBitmapBuffer(output, source)
  const bits = [...output.bits]
  if (!copy) {
    for (let row = 0; row < source.height; row += 1) {
      for (let column = 0; column < source.width; column += 1) {
        bits[(source.y + row) * surface.width + source.x + column] = 0
      }
    }
  }
  for (let row = 0; row < moved.height; row += 1) {
    for (let column = 0; column < moved.width; column += 1) {
      bits[(destination.y + row) * surface.width + destination.x + column] =
        moved.bits[row * moved.width + column] ?? 0
    }
  }
  return createBitmapWriteCommands(
    project,
    screen,
    config,
    { x: 0, y: 0 },
    { ...output, bits },
  )
}

function bitLocation(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  x: number,
  y: number,
  multicolourCoordinates: boolean,
) {
  const hardware = getHardwareProfile(project.target.hardware)
  const pixelColumnsPerCell = multicolourCoordinates
    ? hardware.character.width / 2
    : hardware.character.width
  const cellColumn = Math.floor(x / pixelColumnsPerCell)
  const cellRow = Math.floor(y / project.target.characterHeight)
  const screenColumn = config.firstColumn + cellColumn
  const screenRow = config.firstRow + cellRow
  const cellIndex = screenRow * project.target.columns + screenColumn
  const multicolour = decodeColourCell(
    hardware,
    screen.colourRam[cellIndex] ?? 0,
  ).multicolour
  const localPixelColumn = x % pixelColumnsPerCell
  return {
    cellIndex,
    characterIndex: screen.characterRam[cellIndex] ?? 0,
    characterRow: y % project.target.characterHeight,
    multicolourCoordinates,
    multicolour,
    selectorShift: hardware.character.width - 2 -
      (multicolourCoordinates
        ? localPixelColumn
        : Math.floor(localPixelColumn / 2)) * 2,
    mask: 1 << (hardware.character.width - 1 - localPixelColumn),
  }
}

export function createBitmapFillBuffer(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  rect: BitmapRect,
  source: PixelColourSource,
): BitmapBuffer {
  const hardware = getHardwareProfile(project.target.hardware)
  const multicolourCoordinates = bitmapCoordinatesUseMulticolourPixels(
    project,
    screen,
    config,
  )
  const selector = pixelSourceValue(hardware, source)
  const bits: number[] = []
  for (let row = 0; row < rect.height; row += 1) {
    for (let column = 0; column < rect.width; column += 1) {
      const x = rect.x + column
      const location = bitLocation(
        project,
        screen,
        config,
        x,
        rect.y + row,
        multicolourCoordinates,
      )
      bits.push(location.multicolourCoordinates
        ? selector
        : location.multicolour
          ? (selector >> (1 - (x % hardware.character.width) % 2)) & 1
          : selector >= 2 ? 1 : 0)
    }
  }
  return { width: rect.width, height: rect.height, bits }
}

export function readBitmapBuffer(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  rect: BitmapRect,
): BitmapBuffer {
  const surface = bitmapSurfaceSize(project, screen, config)
  const multicolourCoordinates = bitmapCoordinatesUseMulticolourPixels(
    project,
    screen,
    config,
  )
  if (!bitmapRectContains({ x: 0, y: 0, ...surface }, rect)) {
    throw new RangeError('Bitmap selection is outside the observed screen range')
  }
  const bits: number[] = []
  for (let row = 0; row < rect.height; row += 1) {
    for (let column = 0; column < rect.width; column += 1) {
      const location = bitLocation(
        project,
        screen,
        config,
        rect.x + column,
        rect.y + row,
        multicolourCoordinates,
      )
      const rowValue = project.characters[location.characterIndex]
        ?.rows[location.characterRow] ?? 0
      bits.push(location.multicolourCoordinates
        ? (rowValue >> location.selectorShift) & 0b11
        : (rowValue & location.mask) === 0 ? 0 : 1)
    }
  }
  return { width: rect.width, height: rect.height, bits }
}

export function cropBitmapBuffer(
  buffer: BitmapBuffer,
  rect: BitmapRect,
): BitmapBuffer {
  if (!bitmapRectContains(
    { x: 0, y: 0, width: buffer.width, height: buffer.height },
    rect,
  )) {
    throw new RangeError('Bitmap crop is outside the source buffer')
  }
  const bits: number[] = []
  for (let row = 0; row < rect.height; row += 1) {
    const start = (rect.y + row) * buffer.width + rect.x
    bits.push(...buffer.bits.slice(start, start + rect.width))
  }
  return { width: rect.width, height: rect.height, bits }
}

export function createBitmapWriteCommands(
  project: ProjectSnapshot,
  screen: BitmapScreen,
  config: BitmapEditorConfig,
  origin: BitmapPoint,
  buffer: BitmapBuffer,
): readonly ReplaceCharacterBitmapCommand[] {
  const surface = bitmapSurfaceSize(project, screen, config)
  const multicolourCoordinates = bitmapCoordinatesUseMulticolourPixels(
    project,
    screen,
    config,
  )
  const changedRows = new Map<number, number[]>()
  for (let row = 0; row < buffer.height; row += 1) {
    const y = origin.y + row
    if (y < 0 || y >= surface.height) {
      continue
    }
    for (let column = 0; column < buffer.width; column += 1) {
      const x = origin.x + column
      if (x < 0 || x >= surface.width) {
        continue
      }
      const bit = buffer.bits[row * buffer.width + column] ?? 0
      const location = bitLocation(
        project,
        screen,
        config,
        x,
        y,
        multicolourCoordinates,
      )
      const character = project.characters[location.characterIndex]
      if (character === undefined) {
        continue
      }
      const rows = changedRows.get(location.characterIndex) ?? [...character.rows]
      if (!changedRows.has(location.characterIndex)) {
        changedRows.set(location.characterIndex, rows)
      }
      const current = rows[location.characterRow] ?? 0
      if (location.multicolourCoordinates) {
        const mask = 0b11 << location.selectorShift
        rows[location.characterRow] =
          (current & ~mask) | ((bit & 0b11) << location.selectorShift)
      } else {
        rows[location.characterRow] = bit === 0
          ? current & ~location.mask
          : current | location.mask
      }
    }
  }
  return [...changedRows.entries()]
    .filter(([characterIndex, rows]) => rows.some(
      (row, index) => row !== project.characters[characterIndex]?.rows[index],
    ))
    .map(([characterIndex, rows]) => ({
      type: 'character/replace-bitmap',
      characterIndex,
      rows,
    }))
}

function rowsFromBuffer(buffer: BitmapBuffer): number[][] {
  return Array.from({ length: buffer.height }, (_, row) =>
    [...buffer.bits.slice(row * buffer.width, (row + 1) * buffer.width)],
  )
}

function bufferFromRows(rows: readonly (readonly number[])[]): BitmapBuffer {
  return {
    width: rows[0]?.length ?? 0,
    height: rows.length,
    bits: rows.flatMap((row) => [...row]),
  }
}

function rotateRows(
  rows: readonly (readonly number[])[],
  clockwise: boolean,
): number[][] {
  const size = rows.length
  return Array.from({ length: size }, (_, targetRow) =>
    Array.from({ length: size }, (_, targetColumn) =>
      clockwise
        ? rows[size - 1 - targetColumn]?.[targetRow] ?? 0
        : rows[targetColumn]?.[size - 1 - targetRow] ?? 0,
    ),
  )
}

export function transformBitmapBuffer(
  buffer: BitmapBuffer,
  operation: BitmapOperation,
  multicolourPixels = false,
): BitmapBuffer {
  const rows = rowsFromBuffer(buffer)
  switch (operation) {
    case 'clear':
      return { ...buffer, bits: buffer.bits.map(() => 0) }
    case 'invert':
      return {
        ...buffer,
        bits: buffer.bits.map((pixel) => multicolourPixels
          ? pixel ^ 0b11
          : pixel === 0 ? 1 : 0),
      }
    case 'flip-horizontal':
      if (multicolourPixels) {
        return bufferFromRows(rows.map((row) => row.reverse().map((pixel) =>
          ((pixel & 0b01) << 1) | ((pixel & 0b10) >> 1),
        )))
      }
      return bufferFromRows(rows.map((row) => [...row].reverse()))
    case 'flip-horizontal-multicolour':
      if (multicolourPixels) {
        return bufferFromRows(rows.map((row) => [...row].reverse()))
      }
      if (buffer.width % 2 !== 0) {
        throw new RangeError('MC horizontal flip requires an even selection width')
      }
      return bufferFromRows(rows.map((row) => {
        const pairs = Array.from(
          { length: row.length / 2 },
          (_, index) => row.slice(index * 2, index * 2 + 2),
        )
        return pairs.reverse().flatMap((pair) => pair)
      }))
    case 'flip-vertical':
      return bufferFromRows([...rows].reverse())
    case 'shift-up':
      return bufferFromRows(rows.length === 0
        ? rows
        : [...rows.slice(1), rows[0] ?? []])
    case 'shift-down':
      return bufferFromRows(rows.length === 0
        ? rows
        : [rows.at(-1) ?? [], ...rows.slice(0, -1)])
    case 'shift-left':
      return bufferFromRows(rows.map((row) => row.length === 0
        ? row
        : [...row.slice(1), row[0] ?? 0]))
    case 'shift-right':
      return bufferFromRows(rows.map((row) => row.length === 0
        ? row
        : [row.at(-1) ?? 0, ...row.slice(0, -1)]))
    case 'rotate-clockwise':
    case 'rotate-counterclockwise':
      if (buffer.width !== buffer.height) {
        throw new RangeError('Rotation requires a square bitmap selection')
      }
      return bufferFromRows(
        rotateRows(rows, operation === 'rotate-clockwise'),
      )
  }
}
