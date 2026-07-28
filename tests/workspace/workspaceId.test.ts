import { describe, expect, it } from 'vitest'
import { createWorkspaceId } from '../../src/workspace/workspaceId'

describe('workspace IDs', () => {
  it('uses a browser UUID when available', () => {
    expect(createWorkspaceId('character', {
      randomUUID: () => 'browser-uuid',
    })).toBe('character-browser-uuid')
  })

  it('creates distinct IDs when randomUUID is unavailable over HTTP', () => {
    const first = createWorkspaceId('character', {})
    const second = createWorkspaceId('character', {})

    expect(first).toMatch(/^character-/)
    expect(second).toMatch(/^character-/)
    expect(second).not.toBe(first)
  })

  it('falls back if a browser blocks randomUUID', () => {
    expect(createWorkspaceId('bitmap', {
      randomUUID: () => {
        throw new DOMException('Unavailable in an insecure context')
      },
    })).toMatch(/^bitmap-/)
  })
})
