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
})
