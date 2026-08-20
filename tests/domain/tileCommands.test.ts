import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import {
  InvalidProjectCommandError,
  mutateProject,
  type ProjectCommand,
} from '../../src/domain/commands'
import { createDefaultProject } from '../../src/domain/project'
import type { ProjectState } from '../../src/domain/types'

function apply(project: ProjectState, command: ProjectCommand): ProjectState {
  return produce(project, (draft) => {
    const replacement = mutateProject(draft, command)
    if (replacement !== undefined) {
      Object.assign(draft, replacement)
    }
  })
}

describe('tile commands', () => {
  it('creates a default tile set and tile map', () => {
    const project = createDefaultProject()

    expect(project.tileSet.charRows).toBe(2)
    expect(project.tileSet.charCols).toBe(2)
    expect(project.tileSet.tiles).toHaveLength(1)
    expect(project.tileSet.tiles[0]!.charCells).toHaveLength(4)
    expect(project.tileMap.rows).toBe(64)
    expect(project.tileMap.cols).toBe(38)
    expect(project.tileMap.cells).toHaveLength(64 * 38)
  })

  it('sets a tile map cell to the focused tile', () => {
    const project = apply(createDefaultProject(), {
      type: 'tilemap/set-cell',
      cellIndex: 10,
      tileIndex: 0,
    })

    expect(project.tileMap.cells[10]).toBe(0)
  })

  it('rejects a tile map cell outside the map', () => {
    const project = createDefaultProject()
    const outOfRange = project.tileMap.cells.length

    expect(() =>
      apply(project, { type: 'tilemap/set-cell', cellIndex: outOfRange, tileIndex: 0 }),
    ).toThrow(InvalidProjectCommandError)
  })

  it('adds a blank tile', () => {
    const project = apply(createDefaultProject(), { type: 'tile/add' })

    expect(project.tileSet.tiles).toHaveLength(2)
    expect(project.tileSet.tiles[1]!.charCells).toHaveLength(4)
  })

  it('refuses to add a tile beyond the maximum count', () => {
    const project = structuredClone(createDefaultProject())
    project.tileSet.tiles = Array.from(
      { length: 256 },
      () => ({ charCells: [0, 0, 0, 0] }),
    )

    expect(() => apply(project, { type: 'tile/add' })).toThrow(
      InvalidProjectCommandError,
    )
  })

  it('removes a tile and clamps the tile map', () => {
    const project = structuredClone(createDefaultProject())
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    project.tileMap.cells[0] = 1

    const next = apply(project, { type: 'tile/remove', tileIndex: 1 })

    expect(next.tileSet.tiles).toHaveLength(1)
    expect(next.tileMap.cells[0]).toBe(0)
  })

  it('remaps the tile map when removing the first tile', () => {
    const project = structuredClone(createDefaultProject())
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    // Map references tiles 0, 1, 2.
    project.tileMap.cells[0] = 0
    project.tileMap.cells[1] = 1
    project.tileMap.cells[2] = 2

    const next = apply(project, { type: 'tile/remove', tileIndex: 0 })

    expect(next.tileSet.tiles).toHaveLength(2)
    // 0 -> 0 (was the removed tile), 1 -> 0, 2 -> 1.
    expect(next.tileMap.cells[0]).toBe(0)
    expect(next.tileMap.cells[1]).toBe(0)
    expect(next.tileMap.cells[2]).toBe(1)
  })

  it('remaps the tile map when removing a middle tile', () => {
    const project = structuredClone(createDefaultProject())
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    // Map references tiles 0, 1, 2, 3.
    project.tileMap.cells[0] = 0
    project.tileMap.cells[1] = 1
    project.tileMap.cells[2] = 2
    project.tileMap.cells[3] = 3

    const next = apply(project, { type: 'tile/remove', tileIndex: 1 })

    expect(next.tileSet.tiles).toHaveLength(3)
    // 0 -> 0, 1 -> 0 (removed), 2 -> 1, 3 -> 2.
    expect(next.tileMap.cells[0]).toBe(0)
    expect(next.tileMap.cells[1]).toBe(0)
    expect(next.tileMap.cells[2]).toBe(1)
    expect(next.tileMap.cells[3]).toBe(2)
  })

  it('remaps the tile map when removing the last tile', () => {
    const project = structuredClone(createDefaultProject())
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    project.tileSet.tiles.push({ charCells: [0, 0, 0, 0] })
    // Map references tiles 0, 1, 2.
    project.tileMap.cells[0] = 0
    project.tileMap.cells[1] = 1
    project.tileMap.cells[2] = 2

    const next = apply(project, { type: 'tile/remove', tileIndex: 2 })

    expect(next.tileSet.tiles).toHaveLength(2)
    // 0 -> 0, 1 -> 1, 2 -> 0 (removed).
    expect(next.tileMap.cells[0]).toBe(0)
    expect(next.tileMap.cells[1]).toBe(1)
    expect(next.tileMap.cells[2]).toBe(0)
  })

  it('refuses to remove the last remaining tile', () => {
    const project = createDefaultProject()

    expect(() => apply(project, { type: 'tile/remove', tileIndex: 0 })).toThrow(
      InvalidProjectCommandError,
    )
  })

  it('sets a tile character cell', () => {
    const project = apply(createDefaultProject(), {
      type: 'tile/set-char-cell',
      tileIndex: 0,
      charCellIndex: 2,
      character: 65,
    })

    expect(project.tileSet.tiles[0]!.charCells[2]).toBe(65)
  })

  it('resizes the tile character grid and preserves the top-left region', () => {
    const project = structuredClone(createDefaultProject())
    project.tileSet.tiles[0]!.charCells = [1, 2, 3, 4]

    const next = apply(project, {
      type: 'tile/geometry',
      charRows: 1,
      charCols: 2,
    })

    expect(next.tileSet.charRows).toBe(1)
    expect(next.tileSet.charCols).toBe(2)
    expect(next.tileSet.tiles[0]!.charCells).toEqual([1, 2])
  })

  it('resizes the tile map and preserves the top-left region', () => {
    const project = structuredClone(createDefaultProject())

    const next = apply(project, {
      type: 'tilemap/resize',
      rows: 2,
      cols: 2,
    })

    expect(next.tileMap.rows).toBe(2)
    expect(next.tileMap.cols).toBe(2)
    expect(next.tileMap.cells).toHaveLength(4)
  })

  it('rejects an unsupported tile character dimension', () => {
    const project = createDefaultProject()

    expect(() =>
      apply(project, { type: 'tile/geometry', charRows: 9, charCols: 2 }),
    ).toThrow(InvalidProjectCommandError)
  })
})
