import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  getVic20UppercaseRomCharacter,
  VIC20_UPPERCASE_ROM_BYTES,
  vic20ScreenCodeForText,
} from '../../src/hardware/vic20Rom'

describe('VIC-20 character ROM defaults', () => {
  it('contains all 256 eight-row upper-case/graphics characters', () => {
    expect(VIC20_UPPERCASE_ROM_BYTES).toHaveLength(256 * 8)
    expect(
      createHash('sha256')
        .update(Uint8Array.from(VIC20_UPPERCASE_ROM_BYTES))
        .digest('hex'),
    ).toBe('554d51d51ee2a9ec408d62fee2a804056d158c55f69891b70a5f22db5369f4e4')
    expect(getVic20UppercaseRomCharacter(1)).toEqual([
      0x18, 0x24, 0x42, 0x7e, 0x42, 0x42, 0x42, 0x00,
    ])
    expect(getVic20UppercaseRomCharacter(129)).toEqual([
      0xe7, 0xdb, 0xbd, 0x81, 0xbd, 0xbd, 0xbd, 0xff,
    ])
  })

  it('seeds a standard new project with ROM characters and visible text', () => {
    const project = createDefaultProject()
    const welcomeLines = [
      { row: 0, column: 0, text: '** VIC 20 SCREEN **' },
      { row: 1, column: 0, text: '** DESIGNER **' },
      { row: 3, column: 0, text: 'READY' },
    ]

    expect(project.characters[1]!.rows).toEqual(
      getVic20UppercaseRomCharacter(1),
    )
    welcomeLines.forEach(({ row, column, text }) => {
      const start = row * 22 + column
      const encoded = Array.from(text, vic20ScreenCodeForText)
      expect(
        project.screens[0]!.characterRam.slice(start, start + encoded.length),
      ).toEqual(encoded)
      expect(
        project.screens[0]!.colourRam.slice(start, start + encoded.length),
      ).toEqual(Array.from({ length: encoded.length }, () => 6))
    })
    expect(project.screens[0]!.characterRam[4 * 22]).toBe(160)
    expect(project.screens[0]!.colourRam[4 * 22]).toBe(6)
  })

  it('keeps the welcome title on one line when the logical screen is wide enough', () => {
    const project = createDefaultProject({
      columns: 28,
      rows: 8,
      screenTemplate: 'welcome',
    })
    const title = Array.from(
      '** VIC 20 SCREEN DESIGNER **',
      vic20ScreenCodeForText,
    )

    expect(project.screens[0]!.characterRam.slice(0, 28)).toEqual(title)
  })

  it('can still create blank data for import and isolated editing', () => {
    const project = createDefaultProject({
      columns: 2,
      rows: 1,
      characterTemplate: 'blank',
      screenTemplate: 'blank',
    })

    expect(project.characters[1]!.rows).toEqual(Array.from({ length: 8 }, () => 0))
    expect(project.screens[0]!.characterRam).toEqual([32, 32])
    expect(project.screens[0]!.colourRam).toEqual([6, 6])
  })
})
