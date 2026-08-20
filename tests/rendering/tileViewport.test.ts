import { describe, expect, it } from 'vitest'
import {
  clampTileMapViewport,
  fitTileMapViewport,
  MAX_TILE_MAP_VIEWPORT_AXIS_PIXELS,
  MAX_TILE_MAP_VIEWPORT_PIXELS,
} from '../../src/rendering'

describe('tile map viewport fitting', () => {
  it('returns the full map when it already fits the pixel budget', () => {
    // Default-ish map: 38 cols x 64 rows, 18x18 cells.
    const fitted = fitTileMapViewport(38, 64, 18, 18)

    expect(fitted).toEqual({ column: 0, row: 0, columns: 38, rows: 64 })
  })

  it('bounds a very large map within the pixel budget', () => {
    // Maximum map: 255x255, large 66x130 cells.
    const fitted = fitTileMapViewport(255, 255, 66, 130)

    expect(fitted.columns).toBeLessThanOrEqual(255)
    expect(fitted.rows).toBeLessThanOrEqual(255)
    expect(fitted.columns * 66 * fitted.rows * 130).toBeLessThanOrEqual(
      MAX_TILE_MAP_VIEWPORT_PIXELS,
    )
  })

  it('preserves the map pixel aspect ratio when scaling down', () => {
    const fitted = fitTileMapViewport(255, 255, 66, 130)

    // A square map (in cells) should stay roughly square in pixels after
    // fitting, even when the per-axis caps bind.
    const pixelWidth = fitted.columns * 66
    const pixelHeight = fitted.rows * 130
    const ratio = pixelWidth / pixelHeight
    expect(ratio).toBeGreaterThan(0.9)
    expect(ratio).toBeLessThan(1.1)
  })

  it('never returns a zero-sized viewport', () => {
    const fitted = fitTileMapViewport(255, 255, 66, 130)

    expect(fitted.columns).toBeGreaterThanOrEqual(1)
    expect(fitted.rows).toBeGreaterThanOrEqual(1)
  })

  it('caps a very wide map by the per-axis pixel limit', () => {
    // 255 columns of 66px cells is 16,830px wide — far beyond the per-axis
    // canvas limit even though the total pixel count is small.
    const fitted = fitTileMapViewport(255, 1, 66, 130)

    expect(fitted.columns * 66).toBeLessThanOrEqual(
      MAX_TILE_MAP_VIEWPORT_AXIS_PIXELS,
    )
    expect(fitted.rows).toBe(1)
  })

  it('caps a very tall map by the per-axis pixel limit', () => {
    // 255 rows of 130px cells is 33,150px tall — beyond the per-axis limit.
    const fitted = fitTileMapViewport(1, 255, 66, 130)

    expect(fitted.rows * 130).toBeLessThanOrEqual(
      MAX_TILE_MAP_VIEWPORT_AXIS_PIXELS,
    )
    expect(fitted.columns).toBe(1)
  })
})

describe('tile map viewport clamping', () => {
  it('clamps the viewport to the map bounds', () => {
    const clamped = clampTileMapViewport(
      { column: 100, row: 100, columns: 50, rows: 50 },
      38,
      64,
      18,
      18,
    )

    expect(clamped.column + clamped.columns).toBeLessThanOrEqual(38)
    expect(clamped.row + clamped.rows).toBeLessThanOrEqual(64)
  })

  it('clamps the viewport to the fitted pixel budget', () => {
    const clamped = clampTileMapViewport(
      { column: 0, row: 0, columns: 255, rows: 255 },
      255,
      255,
      66,
      130,
    )

    expect(clamped.columns * 66 * clamped.rows * 130).toBeLessThanOrEqual(
      MAX_TILE_MAP_VIEWPORT_PIXELS,
    )
  })

  it('keeps the viewport origin non-negative', () => {
    const clamped = clampTileMapViewport(
      { column: -5, row: -5, columns: 10, rows: 10 },
      38,
      64,
      18,
      18,
    )

    expect(clamped.column).toBeGreaterThanOrEqual(0)
    expect(clamped.row).toBeGreaterThanOrEqual(0)
  })
})
