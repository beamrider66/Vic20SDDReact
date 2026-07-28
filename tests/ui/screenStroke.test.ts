import { describe, expect, it } from 'vitest'
import {
  constrainScreenStrokeTarget,
  screenStrokeCellsBetween,
} from '../../src/ui/screen/stroke'

describe('screen drawing strokes', () => {
  it('fills every horizontal cell skipped by pointer movement', () => {
    expect(screenStrokeCellsBetween(
      { row: 2, column: 1 },
      { row: 2, column: 4 },
      10,
    )).toEqual([
      { row: 2, column: 1, index: 21 },
      { row: 2, column: 2, index: 22 },
      { row: 2, column: 3, index: 23 },
      { row: 2, column: 4, index: 24 },
    ])
  })

  it('interpolates a gap-free diagonal stroke', () => {
    expect(screenStrokeCellsBetween(
      { row: 1, column: 1 },
      { row: 4, column: 3 },
      10,
    )).toEqual([
      { row: 1, column: 1, index: 11 },
      { row: 2, column: 2, index: 22 },
      { row: 3, column: 2, index: 32 },
      { row: 4, column: 3, index: 43 },
    ])
  })

  it('locks a modified stroke to its dominant horizontal axis', () => {
    const constrained = constrainScreenStrokeTarget(
      { row: 4, column: 4 },
      { row: 6, column: 9 },
    )

    expect(constrained).toEqual({
      target: { row: 4, column: 9 },
      axis: 'horizontal',
    })
    expect(constrainScreenStrokeTarget(
      { row: 4, column: 4 },
      { row: 10, column: 2 },
      constrained.axis,
    )).toEqual({
      target: { row: 4, column: 2 },
      axis: 'horizontal',
    })
  })

  it('locks a modified stroke to its dominant vertical axis', () => {
    expect(constrainScreenStrokeTarget(
      { row: 4, column: 4 },
      { row: 10, column: 6 },
    )).toEqual({
      target: { row: 10, column: 4 },
      axis: 'vertical',
    })
  })
})
