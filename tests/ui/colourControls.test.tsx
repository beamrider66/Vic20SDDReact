import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSessionProvider } from '../../src/state/ProjectSessionContext'
import { GlobalRegisterRuler } from '../../src/ui/GlobalRegisterRuler'
import { PixelSourcePicker } from '../../src/ui/character/PixelSourcePicker'

function renderWithProject(content: React.ReactNode): string {
  return renderToStaticMarkup(
    <ProjectSessionProvider initialProject={createDefaultProject()}>
      {content}
    </ProjectSessionProvider>,
  )
}

describe('VIC colour controls', () => {
  it('keeps global register mutation in one compact ruler', () => {
    const markup = renderWithProject(<GlobalRegisterRuler />)

    expect(markup.match(/<select/g)).toHaveLength(3)
    expect(markup).toContain('Background register colour')
    expect(markup).toContain('Border register colour')
    expect(markup).toContain('Auxiliary register colour')
    expect(markup).not.toContain('CHAR colour')
  })

  it('shows four pixel sources but only a CHAR colour dropdown', () => {
    const markup = renderWithProject(
      <PixelSourcePicker
        mode="hires"
        selected="character"
        characterColour={6}
        onChange={() => undefined}
        onCharacterColourChange={() => undefined}
      />,
    )

    for (const label of ['BG', 'Border', 'CHAR', 'AUX']) {
      expect(markup).toContain(`>${label}<`)
    }
    expect(markup.match(/<select/g)).toHaveLength(1)
    expect(markup).toContain('aria-label="Paint with CHAR"')
    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain('Border requires multicolour mode')
    expect(markup).toContain('AUX requires multicolour mode')
  })
})
