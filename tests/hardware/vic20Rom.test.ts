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
    const firstLine = Array.from('VIC20 SDD REACT', vic20ScreenCodeForText)
    const firstLineStart = 10 * 22 + 3

    expect(project.characters[1]!.rows).toEqual(
      getVic20UppercaseRomCharacter(1),
    )
    expect(
      project.screens[0]!.characterRam.slice(
        firstLineStart,
        firstLineStart + firstLine.length,
      ),
    ).toEqual(firstLine)
    expect(
      project.screens[0]!.colourRam.slice(
        firstLineStart,
        firstLineStart + firstLine.length,
      ),
    ).toEqual(Array.from({ length: firstLine.length }, () => 6))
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
