import { describe, expect, it } from 'vitest'
import { decodeColourCell, encodeColourCell } from '../../src/domain/colour'
import { createDefaultProject } from '../../src/domain/project'
import { validateProject } from '../../src/domain/validation'
import { VIC20_HARDWARE_PROFILE } from '../../src/hardware/vic20'

describe('VIC project validation', () => {
  it('accepts a newly created standard project', () => {
    const result = validateProject(createDefaultProject())

    expect(result).toEqual({ valid: true, issues: [] })
  })

  it('rejects register and colour-RAM values unavailable on real hardware', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.registers.border = 8
    project.registers.auxiliary = 16
    project.screens[0]!.colourRam[0] = 16

    const result = validateProject(project)

    expect(result.valid).toBe(false)
    expect(result.issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining([
        'registers.border',
        'registers.auxiliary',
        'screens[0].colourRam[0]',
      ]),
    )
  })

  it('encodes character colour and multicolour mode in one colour-RAM nibble', () => {
    expect(encodeColourCell(VIC20_HARDWARE_PROFILE, 2, true)).toBe(10)
    expect(decodeColourCell(VIC20_HARDWARE_PROFILE, 10)).toEqual({
      characterColour: 2,
      multicolour: true,
    })
  })

  it('accepts a logical screen larger than the default VIC-20 viewport', () => {
    const project = createDefaultProject({ columns: 80, rows: 50 })

    expect(validateProject(project)).toEqual({ valid: true, issues: [] })
    expect(project.screens[0]!.characterRam).toHaveLength(4_000)
  })

  it('retains an application safety budget for logical screen allocation', () => {
    expect(() => createDefaultProject({ columns: 2_048, rows: 1_024 })).toThrow(
      'Logical screen may contain at most 1048576 cells',
    )
  })

  it('requires the keyboard character base to name a character slot', () => {
    const project = createDefaultProject()
    project.keyboardCharacterBase = 256

    const result = validateProject(project)

    expect(result.valid).toBe(false)
    expect(result.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: 'keyboardCharacterBase' }),
    ]))
  })
})
