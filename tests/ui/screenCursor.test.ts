import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import {
  createScreenDrawCursor,
  createScreenDrawCursorSvg,
} from '../../src/ui/screen/cursor'

describe('screen draw cursor', () => {
  it('renders the selected hires character and current colours', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.characters[7]!.rows.fill(0)
    project.characters[7]!.rows[0] = 0b10000000

    const svg = createScreenDrawCursorSvg(project, 7, 6, false)

    expect(svg).toContain('width="26" height="26"')
    expect(svg).toContain('fill="#ffffff"')
    expect(svg).toContain('x="1" y="1" width="3" height="3" fill="#1a34ff"')
  })

  it('renders double-width selectors for the selected multicolour character', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.characters[9]!.rows.fill(0)
    project.characters[9]!.rows[0] = 0b11000000

    const svg = createScreenDrawCursorSvg(project, 9, 6, true)

    expect(svg).toContain('x="1" y="1" width="6" height="3"')
    expect(svg).toContain('fill="#b61f21"')
  })

  it('produces a CSS cursor data URL with a drawing fallback', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    const cursor = createScreenDrawCursor(project, 0, 6, false)

    expect(cursor).toMatch(/^url\("data:image\/svg\+xml,/)
    expect(cursor).toContain('%3Csvg')
    expect(cursor).toMatch(/\) 1 1, crosshair$/)
  })
})
