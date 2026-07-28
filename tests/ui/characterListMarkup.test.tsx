import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSessionProvider } from '../../src/state/ProjectSessionContext'
import { CharacterList } from '../../src/ui/character/CharacterList'

describe('character list presentation', () => {
  it('uses neutral glyph colours and exposes per-row MC preview controls', () => {
    const markup = renderToStaticMarkup(
      <ProjectSessionProvider initialProject={createDefaultProject()}>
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
    expect(markup).toContain('fill="#ffffff"')
    expect(markup).toContain('fill="#000000"')
    expect(markup).toContain('aria-label="Character 1 multicolour preview"')
    expect(markup).toContain('aria-label="Character 1 multicolour preview" title="Transient MC preview for 1 row; not a character attribute" checked=""')
  })
})
