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

  it('reports deferred tile sections without treating their bytes as screen data', () => {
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

    expect(result.warnings).toContain('Tile and tile-map data is deferred and was not imported')
    expect(result.project.screens[0]!.characterRam).toEqual([4])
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
