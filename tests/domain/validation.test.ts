import { describe, expect, it } from 'vitest'
import { decodeColourCell, encodeColourCell } from '../../src/domain/colour'
import { createDefaultProject } from '../../src/domain/project'
import { validateProject } from '../../src/domain/validation'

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
    expect(encodeColourCell(2, true)).toBe(10)
    expect(decodeColourCell(10)).toEqual({
      characterColour: 2,
      multicolour: true,
    })
  })
})

