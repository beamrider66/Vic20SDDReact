import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'

describe('project creation', () => {
  it('creates the five fixed VIC-20 screen slots', () => {
    const project = createDefaultProject()

    expect(project.screens).toHaveLength(5)
    expect(project.screens.map((screen) => screen.name)).toEqual([
      'Screen 1',
      'Screen 2',
      'Screen 3',
      'Screen 4',
      'Screen 5',
    ])
  })

  it('uses the project background character for every blank screen cell', () => {
    const project = createDefaultProject({
      columns: 2,
      rows: 1,
      screenTemplate: 'blank',
      backgroundCharacter: 96,
    })

    expect(project.backgroundCharacter).toBe(96)
    expect(project.screens.every(
      (screen) => screen.characterRam.every((character) => character === 96),
    )).toBe(true)
  })

  it('defaults the keyboard character base to zero and accepts any character slot', () => {
    expect(createDefaultProject().keyboardCharacterBase).toBe(0)
    expect(createDefaultProject({ keyboardCharacterBase: 255 }).keyboardCharacterBase)
      .toBe(255)
    expect(() => createDefaultProject({ keyboardCharacterBase: 256 })).toThrow(
      'Keyboard character base must be an integer from 0 to 255',
    )
  })
})
