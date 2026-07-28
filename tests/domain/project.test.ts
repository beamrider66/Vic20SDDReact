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
})
