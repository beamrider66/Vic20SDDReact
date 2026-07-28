import { describe, expect, it } from 'vitest'
import {
  SCREEN_ZOOM_STEPS,
  stepScreenZoom,
} from '../../src/ui/screen/zoom'

describe('Screen zoom steps', () => {
  it('steps below fitted width through half and quarter size', () => {
    expect(stepScreenZoom(1, -1)).toBe(0.5)
    expect(stepScreenZoom(0.5, -1)).toBe(0.25)
  })

  it('clamps at the quarter-size and maximum zoom bounds', () => {
    expect(SCREEN_ZOOM_STEPS).toEqual([0.25, 0.5, 1, 2, 3, 4, 5])
    expect(stepScreenZoom(0.25, -1)).toBe(0.25)
    expect(stepScreenZoom(5, 1)).toBe(5)
  })
})
