import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { characterPreviewSourceColours } from '../../src/rendering/characterPreviewColours'

describe('character preview colours', () => {
  it('uses global register colours and neutral CHAR without a screen cell', () => {
    const project = createDefaultProject()

    expect(characterPreviewSourceColours(project, undefined)).toEqual({
      background: '#ffffff',
      border: '#4df0ff',
      character: '#7f8797',
      auxiliary: '#b61f21',
    })
  })

  it('replaces neutral CHAR with the synced screen-cell colour', () => {
    const project = createDefaultProject()

    expect(characterPreviewSourceColours(project, 6).character).toBe('#1a34ff')
  })
})
