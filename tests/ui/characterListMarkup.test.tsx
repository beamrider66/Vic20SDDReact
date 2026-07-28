import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSessionProvider } from '../../src/state/ProjectSessionContext'
import { CharacterList } from '../../src/ui/character/CharacterList'

describe('character list presentation', () => {
  it('uses global BG and neutral CHAR while exposing per-row MC previews', () => {
    const project = createDefaultProject()
    project.registers.background = 2
    const markup = renderToStaticMarkup(
      <ProjectSessionProvider initialProject={project}>
        <CharacterList
          focusedIndex={1}
          selectedIndices={new Set([1])}
          previewModes={new Map([[1, 'multicolour']])}
          onSelect={() => undefined}
          onMulticolourPreviewChange={() => undefined}
        />
      </ProjectSessionProvider>,
    )

    expect(markup).toContain('>MC<')
    expect(markup).toContain('fill="#b61f21"')
    expect(markup).toContain('fill="#7f8797"')
    expect(markup).toContain('aria-label="Character 1 multicolour preview"')
    expect(markup).toContain('aria-label="Character 1 multicolour preview" title="Transient MC preview for 1 row; not a character attribute" checked=""')
  })
})
