import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSessionProvider } from '../../src/state/ProjectSessionContext'
import { CharacterList } from '../../src/ui/character/CharacterList'

describe('character list presentation', () => {
  it('groups Hires and MC previews for original and modified bitmaps', () => {
    const project = createDefaultProject()
    project.registers.background = 2
    const markup = renderToStaticMarkup(
      <ProjectSessionProvider initialProject={project}>
        <CharacterList
          focusedIndex={1}
          selectedIndices={new Set([1])}
          onSelect={() => undefined}
        />
      </ProjectSessionProvider>,
    )

    expect(markup).toContain('Original <small>H / MC</small>')
    expect(markup).toContain('Modified <small>H / MC</small>')
    expect(markup.match(/class="character-preview-pair"/g)).toHaveLength(512)
    expect(markup).toContain('aria-label="Original Hires and multicolour previews"')
    expect(markup).toContain('aria-label="Modified Hires and multicolour previews"')
    expect(markup).toContain('fill="#b61f21"')
    expect(markup).toContain('fill="#7f8797"')
    expect(markup).toContain('fill="#4df0ff"')
    expect(markup).toContain('data-character-index="1" class="selected focused"')
    expect(markup).not.toContain('type="checkbox"')
  })
})
