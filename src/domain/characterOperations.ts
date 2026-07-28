import type { CharacterMode } from './types'

export type CharacterBitmapOperation =
  | 'clear'
  | 'invert'
  | 'flip-horizontal'
  | 'flip-vertical'
  | 'rotate-clockwise'
  | 'rotate-counterclockwise'
  | 'shift-up'
  | 'shift-down'
  | 'shift-left'
  | 'shift-right'

function rotateByteLeft(value: number, bits: number): number {
  return ((value << bits) & 0xff) | (value >>> (8 - bits))
}

function rotateByteRight(value: number, bits: number): number {
  return (value >>> bits) | ((value << (8 - bits)) & 0xff)
}

function reverseBits(value: number): number {
  let reversed = 0
  for (let bit = 0; bit < 8; bit += 1) {
    reversed |= ((value >>> bit) & 1) << (7 - bit)
  }
  return reversed
}

function reverseMulticolourPixels(value: number): number {
  return (
    ((value & 0b00000011) << 6) |
    ((value & 0b00001100) << 2) |
    ((value & 0b00110000) >>> 2) |
    ((value & 0b11000000) >>> 6)
  )
}

function rotateSquareBitmap(
  rows: readonly number[],
  clockwise: boolean,
): number[] {
  if (rows.length !== 8) {
    throw new RangeError('Rotation requires an 8×8 character')
  }
  return Array.from({ length: 8 }, (_, targetRow) => {
    let value = 0
    for (let targetColumn = 0; targetColumn < 8; targetColumn += 1) {
      const sourceRow = clockwise ? 7 - targetColumn : targetColumn
      const sourceColumn = clockwise ? targetRow : 7 - targetRow
      const sourceValue = rows[sourceRow] ?? 0
      const bit = (sourceValue >>> (7 - sourceColumn)) & 1
      value |= bit << (7 - targetColumn)
    }
    return value
  })
}

export function transformCharacterBitmap(
  rows: readonly number[],
  operation: CharacterBitmapOperation,
  mode: CharacterMode,
): number[] {
  const values = rows.map((value) => value & 0xff)
  switch (operation) {
    case 'clear':
      return values.map(() => 0)
    case 'invert':
      return values.map((value) => value ^ 0xff)
    case 'flip-horizontal':
      return values.map(
        mode === 'multicolour' ? reverseMulticolourPixels : reverseBits,
      )
    case 'flip-vertical':
      return [...values].reverse()
    case 'rotate-clockwise':
      return rotateSquareBitmap(values, true)
    case 'rotate-counterclockwise':
      return rotateSquareBitmap(values, false)
    case 'shift-up':
      return values.length === 0 ? [] : [...values.slice(1), values[0] ?? 0]
    case 'shift-down':
      return values.length === 0
        ? []
        : [values.at(-1) ?? 0, ...values.slice(0, -1)]
    case 'shift-left':
      return values.map((value) =>
        rotateByteLeft(value, mode === 'multicolour' ? 2 : 1),
      )
    case 'shift-right':
      return values.map((value) =>
        rotateByteRight(value, mode === 'multicolour' ? 2 : 1),
      )
  }
}

export function swapMulticolourSelectors(
  rows: readonly number[],
  firstSelector: number,
  secondSelector: number,
): number[] {
  if (
    !Number.isInteger(firstSelector) ||
    !Number.isInteger(secondSelector) ||
    firstSelector < 0 ||
    firstSelector > 3 ||
    secondSelector < 0 ||
    secondSelector > 3
  ) {
    throw new RangeError('Multicolour selectors must be integers from 0 to 3')
  }
  return rows.map((rowValue) => {
    let result = 0
    for (let pair = 0; pair < 4; pair += 1) {
      const shift = 6 - pair * 2
      const selector = (rowValue >>> shift) & 0b11
      const replacement = selector === firstSelector
        ? secondSelector
        : selector === secondSelector
          ? firstSelector
          : selector
      result |= replacement << shift
    }
    return result
  })
}
