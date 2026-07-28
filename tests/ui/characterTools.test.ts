import { describe, expect, it } from 'vitest'
import { characterStrokeSourceForButton } from '../../src/ui/character/characterTools'

describe('character editor pointer tools', () => {
  it('uses BG for secondary-button strokes', () => {
    expect(characterStrokeSourceForButton(0, 'character')).toBe('character')
    expect(characterStrokeSourceForButton(0, 'auxiliary')).toBe('auxiliary')
    expect(characterStrokeSourceForButton(2, 'character')).toBe('background')
    expect(characterStrokeSourceForButton(2, 'auxiliary')).toBe('background')
  })
})
