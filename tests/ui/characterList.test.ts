import { describe, expect, it } from 'vitest'
import { createBlankScreen, createDefaultProject } from '../../src/domain/project'
import {
  characterDiffersFromRom,
  formatPetsciiForScreenCode,
  originalCharacterRows,
  setCharacterPreviewModeForSelection,
  summarizeScreenSelectionPreviewModes,
  summarizeCharacterUsage,
  updateCharacterRowSelection,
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

  it('supports legacy plain, additive, and range row selection', () => {
    const noModifiers = { ctrlKey: false, metaKey: false, shiftKey: false }
    const additive = { ctrlKey: true, metaKey: false, shiftKey: false }
    const range = { ctrlKey: false, metaKey: false, shiftKey: true }

    const plain = updateCharacterRowSelection(new Set([2, 3]), 8, noModifiers)
    expect([...plain]).toEqual([8])
    const added = updateCharacterRowSelection(plain, 4, additive)
    expect([...added]).toEqual([8, 4])
    const filled = updateCharacterRowSelection(added, 6, range)
    expect([...filled]).toEqual([4, 5, 6, 7, 8])
  })

  it('derives checked, unchecked, and mixed preview modes from screen cells', () => {
    const modes = summarizeScreenSelectionPreviewModes([
      { characterIndex: 1, multicolour: false },
      { characterIndex: 2, multicolour: true },
      { characterIndex: 3, multicolour: false },
      { characterIndex: 3, multicolour: true },
    ])

    expect(modes.get(1)).toBe('hires')
    expect(modes.get(2)).toBe('multicolour')
    expect(modes.get(3)).toBe('mixed')
    expect(modes.has(4)).toBe(false)
  })

  it('applies an MC preview toggle to all selected rows from a selected row', () => {
    const selected = new Set([2, 3, 4])
    const enabled = setCharacterPreviewModeForSelection(
      new Map([[9, 'multicolour']]),
      3,
      selected,
      true,
    )

    expect([...enabled.entries()]).toEqual([
      [9, 'multicolour'],
      [2, 'multicolour'],
      [3, 'multicolour'],
      [4, 'multicolour'],
    ])

    const disabled = setCharacterPreviewModeForSelection(
      enabled,
      4,
      selected,
      false,
    )
    expect([...disabled.entries()]).toEqual([[9, 'multicolour']])

    const unselected = setCharacterPreviewModeForSelection(
      disabled,
      7,
      selected,
      true,
    )
    expect([...unselected.entries()]).toEqual([
      [9, 'multicolour'],
      [7, 'multicolour'],
    ])
  })
})
