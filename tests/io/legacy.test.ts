import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseLegacyProject } from '../../src/io/legacy/parseLegacyProject'
import { serializeLegacyProject } from '../../src/io/legacy/serializeLegacyProject'
import { createDefaultProject } from '../../src/domain/project'
import { getVic20UppercaseRomCharacter } from '../../src/hardware/vic20Rom'

const fixturePath = fileURLToPath(
  new URL('../fixtures/legacy/minimal-project.txt', import.meta.url),
)

describe('legacy project characterization', () => {
  it('imports settings, character bytes, screen RAM, and colour RAM', () => {
    const text = readFileSync(fixturePath, 'utf8')
    const result = parseLegacyProject(text, { projectName: 'Minimal fixture' })

    expect(result.warnings).toEqual([])
    expect(result.project.name).toBe('Minimal fixture')
    expect(result.project.registers).toMatchObject({
      background: 3,
      border: 0,
      auxiliary: 2,
    })
    expect(result.project.target).toMatchObject({ columns: 2, rows: 2 })
    expect(result.project.screens).toHaveLength(5)
    expect(result.project.characters[0]!.rows).toEqual([
      0x81, 0x42, 0x24, 0x18, 0x18, 0x24, 0x42, 0x81,
    ])
    expect(result.project.screens[0]!.characterRam).toEqual([0, 1, 2, 3])
    expect(result.project.screens[0]!.colourRam).toEqual([1, 10, 3, 12])
  })

  it('decodes the legacy screen and colour RLE representation', () => {
    const text = `
;settings
;rle-encoded=true
;row-count=1
;col-count=4
;screen data0
.byte 4,7
;colour data0
.byte 129,3,10
`

    const result = parseLegacyProject(text)

    expect(result.project.screens[0]!.characterRam).toEqual([7, 7, 7, 7])
    expect(result.project.screens[0]!.colourRam).toEqual([1, 10, 10, 10])
  })

  it('imports tile data without treating its bytes as screen data', () => {
    const text = `
;row-count=1
;col-count=1
;screen data0
.byte 4
;colour data0
.byte 2
;tiles
.byte 99,99,99,99
`

    const result = parseLegacyProject(text)

    // Four bytes at the default 2×2 character grid form one tile.
    expect(result.project.screens[0]!.characterRam).toEqual([4])
    expect(result.project.tileSet.tiles).toHaveLength(1)
    expect(result.project.tileSet.tiles[0]!.charCells).toEqual([99, 99, 99, 99])
  })

  it('imports tile data and layout with explicit geometry settings', () => {
    const text = `
;row-count=1
;col-count=1
;screen data0
.byte 4
;colour data0
.byte 2
;tile char-rows=1
;tile char-cols=2
;tile rows=2
;tile cols=3
;tiles
.byte 1,2,3,4,5,6
;tile Layout
.byte 0,1,0,1,0,1
`

    const result = parseLegacyProject(text)

    expect(result.project.tileSet.charRows).toBe(1)
    expect(result.project.tileSet.charCols).toBe(2)
    expect(result.project.tileSet.tiles).toHaveLength(3)
    expect(result.project.tileSet.tiles[0]!.charCells).toEqual([1, 2])
    expect(result.project.tileSet.tiles[2]!.charCells).toEqual([5, 6])
    expect(result.project.tileMap.rows).toBe(2)
    expect(result.project.tileMap.cols).toBe(3)
    expect(result.project.tileMap.cells).toEqual([0, 1, 0, 1, 0, 1])
  })

  it('round-trips tile data and layout through legacy export and import', () => {
    const project = createDefaultProject({ name: 'Tile round trip' })
    project.tileSet.charRows = 2
    project.tileSet.charCols = 2
    project.tileSet.tiles = [
      { charCells: [10, 20, 30, 40] },
      { charCells: [50, 60, 70, 80] },
    ]
    project.tileMap.rows = 2
    project.tileMap.cols = 2
    project.tileMap.cells = [0, 1, 1, 0]

    const text = serializeLegacyProject(project)
    const result = parseLegacyProject(text, { projectName: 'Tile round trip' })

    expect(result.project.tileSet.charRows).toBe(2)
    expect(result.project.tileSet.charCols).toBe(2)
    expect(result.project.tileSet.tiles).toEqual(project.tileSet.tiles)
    expect(result.project.tileMap.rows).toBe(2)
    expect(result.project.tileMap.cols).toBe(2)
    expect(result.project.tileMap.cells).toEqual([0, 1, 1, 0])
  })

  it('skips tile import when a geometry setting is out of range', () => {
    const text = `
;row-count=1
;col-count=1
;screen data0
.byte 4
;colour data0
.byte 2
;tile char-rows=9
;tile char-cols=2
;tile rows=2
;tile cols=2
;tiles
.byte 1,2,3,4
;tile Layout
.byte 0,1,0,1
`

    const result = parseLegacyProject(text)

    // The invalid setting aborts the whole tile import; the project keeps its
    // default (unmodified) tile set and map.
    expect(result.warnings.some((warning) => warning.includes('tile char-rows'))).toBe(true)
    expect(result.warnings).toContain('Tile data and layout were not imported')
    expect(result.project.tileSet.tiles).toHaveLength(1)
    expect(result.project.tileSet.tiles[0]!.charCells).toEqual([0, 0, 0, 0])
    expect(result.project.tileMap.rows).toBe(64)
    expect(result.project.tileMap.cols).toBe(38)
  })

  it('skips tile import when a geometry setting is not an integer', () => {
    const text = `
;row-count=1
;col-count=1
;screen data0
.byte 4
;colour data0
.byte 2
;tile char-rows=2.5
;tile char-cols=2
;tile rows=2
;tile cols=2
;tiles
.byte 1,2,3,4
;tile Layout
.byte 0,1,0,1
`

    const result = parseLegacyProject(text)

    expect(result.warnings.some((warning) => warning.includes('tile char-rows'))).toBe(true)
    expect(result.warnings).toContain('Tile data and layout were not imported')
    expect(result.project.tileMap.rows).toBe(64)
  })

  it('warns when tile data ends in an incomplete tile', () => {
    const text = `
;row-count=1
;col-count=1
;screen data0
.byte 4
;colour data0
.byte 2
;tile char-rows=1
;tile char-cols=2
;tile rows=1
;tile cols=1
;tiles
.byte 1,2,3
;tile Layout
.byte 0
`

    const result = parseLegacyProject(text)

    // 3 bytes at 2 per tile: one full tile is imported, the trailing byte is
    // reported rather than silently dropped.
    expect(result.project.tileSet.tiles).toHaveLength(1)
    expect(result.project.tileSet.tiles[0]!.charCells).toEqual([1, 2])
    expect(result.warnings.some((warning) => warning.includes('not a multiple'))).toBe(true)
  })

  it('warns when the tile layout has more cells than the map needs', () => {
    const text = `
;row-count=1
;col-count=1
;screen data0
.byte 4
;colour data0
.byte 2
;tile char-rows=1
;tile char-cols=1
;tile rows=1
;tile cols=1
;tiles
.byte 7
;tile Layout
.byte 0,1,2
`

    const result = parseLegacyProject(text)

    expect(result.project.tileMap.cells).toEqual([0])
    expect(result.warnings.some((warning) => warning.includes('extra cells'))).toBe(true)
  })

  it('emits one .byte line per tile so the original line-oriented importer reads them back', () => {
    const project = createDefaultProject({ name: 'Line oriented' })
    project.tileSet.charRows = 2
    project.tileSet.charCols = 2
    project.tileSet.tiles = [
      { charCells: [1, 2, 3, 4] },
      { charCells: [5, 6, 7, 8] },
    ]
    project.tileMap.rows = 1
    project.tileMap.cols = 2
    project.tileMap.cells = [0, 1]

    const text = serializeLegacyProject(project, { radix: 'decimal' })
    const lines = text.split(/\r?\n|\r/)

    // Locate the tile data section (between `;tiles` and `;tile Layout`).
    const start = lines.findIndex((line) => line.trim() === ';tiles')
    const end = lines.findIndex((line) => line.trim() === ';tile Layout')
    expect(start).toBeGreaterThanOrEqual(0)
    expect(end).toBeGreaterThan(start)

    const byteLines = lines
      .slice(start, end)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('.byte'))

    // The original importer creates one tile per `.byte` line, so there must
    // be exactly one line per tile, each holding exactly that tile's cells.
    expect(byteLines).toHaveLength(2)
    expect(byteLines[0]).toBe('.byte 1,2,3,4')
    expect(byteLines[1]).toBe('.byte 5,6,7,8')

    // Simulating the original importer (one tile per line) must reproduce the
    // tiles exactly.
    const importedTiles = byteLines.map((line) =>
      line
        .slice('.byte'.length)
        .split(',')
        .map((value) => Number.parseInt(value, 10)),
    )
    expect(importedTiles).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
    ])
  })

  it('rejects malformed numeric tokens instead of partially parsing them', () => {
    expect(() => parseLegacyProject(';char data\n.byte 12oops')).toThrow(
      'Invalid byte',
    )
    expect(() => parseLegacyProject(';char data\n.byte %102')).toThrow(
      'Invalid byte',
    )
  })

  it('normalizes signed character rows written by the old bitwise inverter', () => {
    const result = parseLegacyProject(`
;char data
.byte -4,-1,-86,-118,0,1,127,255
`)

    expect(result.project.characters[0]!.rows).toEqual([
      252, 255, 170, 138, 0, 1, 127, 255,
    ])
  })

  it('retains VIC ROM characters omitted by the compact legacy export', () => {
    const result = parseLegacyProject(`
;char data
.byte 0,0,0,0,0,0,0,0
`)

    expect(result.project.characters[1]!.rows).toEqual(
      getVic20UppercaseRomCharacter(1),
    )
    expect(result.project.characters[255]!.rows).toEqual(
      getVic20UppercaseRomCharacter(255),
    )
  })

  it('reduces invalid old colour bytes to the hardware colour-RAM nibble', () => {
    const result = parseLegacyProject(`
;row-count=1
;col-count=2
;screen data
.byte 32,1
;colour data
.byte 32,25
`)

    expect(result.project.screens[0]!.colourRam).toEqual([0, 9])
    expect(result.warnings).toContain(
      'Colour screen 0 contained values outside VIC colour RAM; only the low nibble was imported',
    )
  })

  it('restores all five legacy screen slots without collapsing gaps', () => {
    const result = parseLegacyProject(`
;row-count=1
;col-count=1
;screen data3
.byte 7
;colour data3
.byte 2
`)

    expect(result.project.screens).toHaveLength(5)
    expect(result.project.screens[0]!.characterRam).toEqual([32])
    expect(result.project.screens[3]!.characterRam).toEqual([7])
    expect(result.project.screens[3]!.colourRam).toEqual([2])
    expect(result.project.screens[4]!.characterRam).toEqual([32])
  })

  it.each(['decimal', 'hex-dollar', 'hex-c', 'binary'] as const)(
    'round-trips hardware data using %s output',
    (radix) => {
      const project = createDefaultProject({
        name: 'Round trip',
        columns: 2,
        rows: 2,
        characterHeight: 8,
      })
      project.registers = {
        background: 15,
        border: 7,
        auxiliary: 12,
        inverted: false,
      }
      project.characters[2]!.rows = [0, 1, 2, 3, 128, 192, 254, 255]
      project.screens[0]!.characterRam = [2, 2, 32, 255]
      project.screens[0]!.colourRam = [1, 10, 7, 15]
      const secondScreen = project.screens[1]!
      secondScreen.characterRam = [4, 5, 6, 7]
      secondScreen.colourRam = [8, 9, 10, 11]

      const text = serializeLegacyProject(project, { radix, rle: true })
      const imported = parseLegacyProject(text).project

      expect(imported.registers).toEqual(project.registers)
      expect(imported.target).toEqual(project.target)
      expect(imported.characters).toEqual(project.characters)
      expect(imported.screens.slice(0, 2).map((screen) => screen.characterRam)).toEqual(
        project.screens.slice(0, 2).map((screen) => screen.characterRam),
      )
      expect(imported.screens.slice(0, 2).map((screen) => screen.colourRam)).toEqual(
        project.screens.slice(0, 2).map((screen) => screen.colourRam),
      )
    },
  )

  it('round-trips the background character legacy extension', () => {
    const project = createDefaultProject({
      columns: 1,
      rows: 1,
      screenTemplate: 'blank',
      backgroundCharacter: 96,
    })

    const text = serializeLegacyProject(project)

    expect(text).toContain(';background-character=96')
    expect(parseLegacyProject(text).project.backgroundCharacter).toBe(96)
    expect(text).not.toContain(';screen data')
  })

  it('round-trips the keyboard character base legacy extension', () => {
    const project = createDefaultProject({ keyboardCharacterBase: 128 })

    const text = serializeLegacyProject(project)

    expect(text).toContain(';keyboard-character-base=128')
    expect(parseLegacyProject(text).project.keyboardCharacterBase).toBe(128)
  })

  it('uses the compact legacy literal and repeated-value RLE forms', () => {
    const project = createDefaultProject({ columns: 4, rows: 1 })
    project.screens[0]!.characterRam = [7, 7, 7, 1]

    const text = serializeLegacyProject(project, { radix: 'decimal', rle: true })

    expect(text).toContain('.byte  3,7,129')
    expect(parseLegacyProject(text).project.screens[0]!.characterRam).toEqual([
      7, 7, 7, 1,
    ])
  })

  it('omits unmodified trailing ROM characters from code-friendly output', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })

    const text = serializeLegacyProject(project)
    const characterSection = text.split(';screen data')[0] ?? text

    expect(characterSection).toContain('char0: .byte')
    expect(characterSection).not.toContain('char1: .byte')
    expect(text).not.toContain(';screen data')
  })
})
