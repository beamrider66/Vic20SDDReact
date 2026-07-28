import { describe, expect, it } from 'vitest'
import { transformCharacterBitmap } from '../../src/domain/characterOperations'

describe('character bitmap operations', () => {
  it('ports wrapping shifts while respecting multicolour pixel width', () => {
    expect(transformCharacterBitmap(
      [0b10000001],
      'shift-left',
      'hires',
    )).toEqual([0b00000011])
    expect(transformCharacterBitmap(
      [0b10000001],
      'shift-left',
      'multicolour',
    )).toEqual([0b00000110])
    expect(transformCharacterBitmap([1, 2, 3], 'shift-up', 'hires'))
      .toEqual([2, 3, 1])
    expect(transformCharacterBitmap([1, 2, 3], 'shift-down', 'hires'))
      .toEqual([3, 1, 2])
  })

  it('flips hires bits and multicolour selector pairs', () => {
    expect(transformCharacterBitmap(
      [0b10010000],
      'flip-horizontal',
      'hires',
    )).toEqual([0b00001001])
    expect(transformCharacterBitmap(
      [0b00011011],
      'flip-horizontal',
      'multicolour',
    )).toEqual([0b11100100])
  })

  it('clears, inverts, vertically flips, and shifts right with wraparound', () => {
    expect(transformCharacterBitmap([1, 2], 'clear', 'hires')).toEqual([0, 0])
    expect(transformCharacterBitmap([0, 0xf0], 'invert', 'hires'))
      .toEqual([0xff, 0x0f])
    expect(transformCharacterBitmap([1, 2], 'flip-vertical', 'hires'))
      .toEqual([2, 1])
    expect(transformCharacterBitmap(
      [0b10000001],
      'shift-right',
      'hires',
    )).toEqual([0b11000000])
    expect(transformCharacterBitmap(
      [0b10000001],
      'shift-right',
      'multicolour',
    )).toEqual([0b01100000])
  })

  it('rotates square raw bitmaps and rejects 8×16 rotation', () => {
    const point = [0b10000000, 0, 0, 0, 0, 0, 0, 0]
    expect(transformCharacterBitmap(point, 'rotate-clockwise', 'hires'))
      .toEqual([1, 0, 0, 0, 0, 0, 0, 0])
    expect(transformCharacterBitmap(point, 'rotate-counterclockwise', 'hires'))
      .toEqual([0, 0, 0, 0, 0, 0, 0, 128])
    expect(() => transformCharacterBitmap(
      Array.from({ length: 16 }, () => 0),
      'rotate-clockwise',
      'hires',
    )).toThrow('Rotation requires an 8×8 character')
  })
})
