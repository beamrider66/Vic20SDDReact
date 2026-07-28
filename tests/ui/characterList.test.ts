import { describe, expect, it } from 'vitest'
import { createBlankScreen, createDefaultProject } from '../../src/domain/project'
import {
  characterDiffersFromRom,
  formatPetsciiForScreenCode,
  originalCharacterRows,
  summarizeCharacterUsage,
} from '../../src/ui/character/characterListModel'

describe('character list model', () => {
  it('uses the legacy screen-code to PETSCII mapping and ROM comparison', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })

    expect(formatPetsciiForScreenCode(0)).toBe('64 ($40)')
    expect(formatPetsciiForScreenCode(1)).toBe('65 ($41)')
    expect(formatPetsciiForScreenCode(128)).toBe('64 ($40)')
    expect(project.characters[1]!.rows).toEqual(originalCharacterRows(1, 8))
    expect(characterDiffersFromRom(project, 1)).toBe(false)

    project.characters[1]!.rows[0] =
      (project.characters[1]!.rows[0] ?? 0) ^ 0xff
    expect(characterDiffersFromRom(project, 1)).toBe(true)
  })

  it('counts character references across every project screen', () => {
    const project = createDefaultProject({ columns: 2, rows: 1 })
    project.screens[0]!.characterRam = [1, 1]
    const second = createBlankScreen('screen-1', 'Screen 2', 2, 1)
    second.characterRam = [1, 2]
    project.screens.push(second)

    const usage = summarizeCharacterUsage(project)

    expect(usage[1]).toBe(3)
    expect(usage[2]).toBe(1)
    expect(usage[32]).toBe(0)
  })
})
