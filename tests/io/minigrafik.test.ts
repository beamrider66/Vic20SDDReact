import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  createMinigrafikProject,
  MINIGRAFIK_FILE_SIZE,
  parseMinigrafikProject,
  serializeMinigrafikProject,
} from '../../src/io/minigrafik'

describe('MINIGRAFIK compatibility', () => {
  it('initializes the fixed 20 × 12 double-height bitmap layout', () => {
    const project = createMinigrafikProject(createDefaultProject())
    expect(project.target).toMatchObject({ columns: 20, rows: 12, characterHeight: 16 })
    expect(project.screens[0]?.characterRam[0]).toBe(16)
    expect(project.screens[0]?.characterRam[1]).toBe(28)
    expect(project.screens[0]?.characterRam[20]).toBe(17)
    expect(project.screens[0]?.characterRam[239]).toBe(255)
    expect(project.screens[0]?.colourRam.every((value) => value === 0)).toBe(true)
  })

  it('exports the exact PRG envelope accepted by mg_render', () => {
    const project = createMinigrafikProject(createDefaultProject())
    const output = serializeMinigrafikProject(project)
    expect(output).toHaveLength(MINIGRAFIK_FILE_SIZE)
    expect([...output.slice(0, 15)]).toEqual([
      0xf1, 0x10, 0x0c, 0x12, 0xd8, 0x07, 0x9e, 0x20, 0x38, 0x35,
      0x38, 0x34, 0x00, 0x00, 0x00,
    ])
    expect([...output.slice(-6)]).toEqual([0x02, 0xfe, 0xfe, 0xeb, 0x00, 0x0c])
    expect(output[15]! & 0x0f).toBe(0)
  })

  it('refuses projects that are not in MINIGRAFIK geometry', () => {
    expect(() => serializeMinigrafikProject(createDefaultProject())).toThrow(
      '20 × 12',
    )
  })

  it('round-trips bitmap, colour RAM, and VIC colours', () => {
    const source = createMinigrafikProject(createDefaultProject())
    source.registers.background = 6
    source.registers.border = 3
    source.registers.auxiliary = 5
    source.characters[16]!.rows[0] = 0xa5
    source.characters[255]!.rows[15] = 0x5a
    source.screens[0]!.colourRam[0] = 0x0b
    source.screens[0]!.colourRam[1] = 0x04

    const loaded = parseMinigrafikProject(
      serializeMinigrafikProject(source),
      'Round trip',
    )

    expect(loaded.name).toBe('Round trip')
    expect(loaded.registers).toMatchObject({ background: 6, border: 3, auxiliary: 5 })
    expect(loaded.characters[16]!.rows[0]).toBe(0xa5)
    expect(loaded.characters[255]!.rows[15]).toBe(0x5a)
    expect(loaded.screens[0]!.colourRam.slice(0, 2)).toEqual([0x0b, 0x04])
    expect(loaded.screens[0]!.characterRam[239]).toBe(255)
  })

  it('rejects invalid PRG length, header, display routine, and audio volume', () => {
    const valid = serializeMinigrafikProject(
      createMinigrafikProject(createDefaultProject()),
    )
    expect(() => parseMinigrafikProject(valid.slice(1))).toThrow('4097 bytes')

    const badHeader = valid.slice()
    badHeader[0] = badHeader[0]! ^ 0xff
    expect(() => parseMinigrafikProject(badHeader)).toThrow('header mismatch')

    const badRoutine = valid.slice()
    badRoutine[badRoutine.length - 1] = badRoutine[badRoutine.length - 1]! ^ 0xff
    expect(() => parseMinigrafikProject(badRoutine)).toThrow('display routine mismatch')

    const badVolume = valid.slice()
    badVolume[15] = badVolume[15]! | 1
    expect(() => parseMinigrafikProject(badVolume)).toThrow('audio volume')
  })
})
