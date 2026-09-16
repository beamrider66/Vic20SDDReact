import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { ProjectSessionProvider } from '../../src/state/ProjectSessionContext'
import { EditorToolsProvider } from '../../src/state/EditorToolsContext'
import { GlobalRegisterRuler } from '../../src/ui/GlobalRegisterRuler'
import { PixelSourcePicker } from '../../src/ui/character/PixelSourcePicker'
import { ScreenPanel } from '../../src/ui/panels/ScreenPanel'
import { CharacterPanel } from '../../src/ui/panels/CharacterPanel'
import { ProjectPanel } from '../../src/ui/panels/ProjectPanel'
import { BitmapPanel } from '../../src/ui/panels/BitmapPanel'

function renderWithProject(content: React.ReactNode): string {
  return renderToStaticMarkup(
    <ProjectSessionProvider initialProject={createDefaultProject()}>
      {content}
    </ProjectSessionProvider>,
  )
}

describe('VIC colour controls', () => {
  it('keeps only global register mutation in the compact ruler', () => {
    const markup = renderWithProject(<GlobalRegisterRuler />)

    expect(markup.match(/<select/g)).toHaveLength(3)
    expect(markup).not.toContain('Project display palette')
    expect(markup).toContain('class="global-colours-heading"')
    expect(markup).toContain('>Mike (PAL)</small>')
    expect(markup).toContain('Background register colour')
    expect(markup).toContain('Border register colour')
    expect(markup).toContain('Auxiliary register colour')
    expect(markup).toContain('>White<')
    expect(markup).toContain('>Pink<')
    expect(markup).not.toContain('register-swatch')
    expect(markup).not.toContain('CHAR colour')
  })

  it('edits project name and display palette in the singleton Project pane', () => {
    const markup = renderWithProject(<ProjectPanel instanceId="project-primary" />)

    expect(markup).toContain('aria-label="Project name"')
    expect(markup).toContain('value="Untitled"')
    expect(markup).toContain('aria-label="Project display palette"')
    expect(markup).toContain('aria-label="Project background character"')
    expect(markup).toContain('value="32"')
    expect(markup).toContain('aria-label="Project keyboard character base"')
    expect(markup).toContain('max="255"')
    expect(markup).toContain('value="0"')
    expect(markup).toContain('>Mike (PAL)<')
    expect(markup).toContain('>Colodore (PAL)<')
    expect(markup).toContain('>PALette 6561-101_v1<')
    expect(markup).not.toContain('Shared project')
    expect(markup).not.toContain('Hardware valid')
    expect(markup).not.toContain('Panel instance')
  })

  it('shows four pixel sources with a read-only synced CHAR swatch', () => {
    const markup = renderWithProject(
      <PixelSourcePicker
        mode="hires"
        selected="character"
        characterColour={6}
        onChange={() => undefined}
      />,
    )

    for (const label of ['BG', 'Border', 'CHAR', 'AUX']) {
      expect(markup).toContain(`>${label}<`)
    }
    expect(markup).not.toContain('<select')
    expect(markup).toContain('aria-label="Paint with CHAR"')
    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain('style="background-color:#1a34ff"')
    expect(markup).toContain('Synced screen cell CHAR colour: Blue')
    expect(markup).toContain('Border requires multicolour mode')
    expect(markup).toContain('AUX requires multicolour mode')
  })

  it('shows a neutral CHAR swatch when no screen cell is synced', () => {
    const markup = renderWithProject(
      <PixelSourcePicker
        mode="hires"
        selected="character"
        characterColour={undefined}
        onChange={() => undefined}
      />,
    )

    expect(markup).toContain('style="background-color:#7f8797"')
    expect(markup).toContain('No screen cell synced')
  })

  it('gives the live screen bitmap its own hardware source chooser', () => {
    const markup = renderWithProject(
      <BitmapPanel config={{
        screenId: 'screen-0',
        firstRow: 0,
        lastRow: 1,
        firstColumn: 0,
        lastColumn: 2,
      }} />,
    )

    expect(markup).toContain('3×2 characters')
    expect(markup).toContain('aria-label="Pixel colour source"')
    expect(markup).toContain('CHAR colour comes from each observed screen cell')
    expect(markup).toContain('Border requires multicolour mode')
    expect(markup).toContain('AUX requires multicolour mode')
    expect(markup).toContain('>Character boundaries<')
    expect(markup).toContain('>Pixel grid<')
    expect(markup).toContain('aria-label="Bitmap interaction mode"')
    expect(markup).toContain('>Select<')
    expect(markup).toContain('>Draw<')
    expect(markup).toContain('>Transforms<')
    expect(markup).toContain('aria-label="Pixel selection operations"')
    expect(markup).toContain('aria-label="Bitmap transforms"')
    for (const operation of ['Select All', 'Fill', 'Import image...', 'Clear', 'Copy', 'Paste', 'Revert', 'Invert']) {
      expect(markup).toContain(`>${operation}<`)
    }
    for (const operation of ['Horz', 'Vert', 'MC Horz', 'Up', 'Down', 'Left', 'Right', '+90', '−90']) {
      expect(markup).toContain(`>${operation}<`)
    }
    expect(markup).toContain('No pixel selection')
    expect(markup).toContain('Each tile follows its screen cell&#x27;s CHAR colour and MC state')
  })

  it('keeps Character attributes and pixel sources in one command row', () => {
    const markup = renderWithProject(
      <EditorToolsProvider>
        <CharacterPanel
          instanceId="character-primary"
          canSyncToScreen
        />
      </EditorToolsProvider>,
    )

    expect(markup.match(/character-command-row/g)).toHaveLength(1)
    expect(markup).toContain('>Sync to screen<')
    expect(markup).toContain('>Character<')
    expect(markup).toContain('character-mc-label-primary">MC<')
    expect(markup).toContain('character-mc-label-detail">(Multicolor)<')
    expect(markup).toContain('aria-label="Pixel colour source"')
    expect(markup).not.toContain('aria-label="CHAR colour"')
    expect(markup.match(/style="background-color:#7f8797"/g)?.length).toBeGreaterThan(1)
    expect(markup).toContain('aria-label="Character set view"')
    expect(markup).toContain('role="tab" aria-selected="true"')
    expect(markup).toContain('>Grid<')
    expect(markup).toContain('>List<')
    expect(markup).toMatch(/grid-tab" role="tab" aria-selected="false"/)
    expect(markup).toMatch(/list-tab" role="tab" aria-selected="true"/)
    expect(markup).toMatch(/list-panel" role="tabpanel"/)
    expect(markup).toContain('aria-haspopup="menu"')
    expect(markup).toContain('class="character-operations-trigger"')
    expect(markup).toContain('>Operations <span')
    expect(markup).toContain('aria-label="Character bitmap operations"')
    for (const operation of [
      'Clear', 'Copy', 'Paste', 'Invert', 'Revert',
      'Horz', 'Vert', '+90', '−90',
      'Up', 'Down', 'Left', 'Right', 'Show grid',
    ]) {
      expect(markup).toContain(`>${operation}<`)
    }
    expect(markup).toContain('title="Rotate clockwise"')
  })

  it('keeps additional Character editors independent without a Sync control', () => {
    const markup = renderWithProject(
      <EditorToolsProvider>
        <CharacterPanel
          instanceId="character-secondary"
          canSyncToScreen={false}
        />
      </EditorToolsProvider>,
    )

    expect(markup).not.toContain('>Sync to screen<')
    expect(markup).toContain('This additional Character editor keeps an independent')
  })

  it('uses a two-row Screen toolbar with stepper zoom and paste special', () => {
    const markup = renderWithProject(
      <EditorToolsProvider>
        <ScreenPanel instanceId="screen-test" />
      </EditorToolsProvider>,
    )

    expect(markup.match(/screen-toolbar-row/g)).toHaveLength(2)
    expect(markup.match(/screen-toolbar/g)).toHaveLength(3)
    expect(markup).toContain('aria-label="Screen view"')
    expect(markup).toContain('>Normal<')
    expect(markup).toContain('>Colour map<')
    expect(markup).toContain('>MC state<')
    expect(markup).toContain('aria-label="Active screen"')
    expect(markup).toContain('aria-label="Zoom out"')
    expect(markup).toContain('aria-label="Zoom in"')
    expect(markup).toContain('aria-label="Reset zoom to 1×"')
    expect(markup.indexOf('aria-label="Zoom in"')).toBeLessThan(
      markup.indexOf('aria-label="Reset zoom to 1×"'),
    )
    expect(markup.indexOf('aria-label="Reset zoom to 1×"')).toBeLessThan(
      markup.indexOf('<output>1×</output>'),
    )
    expect(markup).toContain('aria-label="Show screen grid"')
    expect(markup).toContain('checked=""')
    expect(markup).toContain('screen-grid-overlay')
    expect(markup).toContain('>Select<')
    expect(markup.indexOf('>Select<')).toBeLessThan(markup.indexOf('>Cut<'))
    expect(markup.indexOf('>Draw<')).toBeLessThan(markup.indexOf('>Cut<'))
    expect(markup).toContain('No selection')
    expect(markup).toContain('aria-label="Select entire screen"')
    expect(markup).toContain('class="screen-select-all-button"')
    expect(markup.indexOf('No selection')).toBeLessThan(
      markup.indexOf('aria-label="Select entire screen"'),
    )
    expect(markup).not.toContain('Paint character')
    expect(markup).toContain('aria-label="Screen tools and selection actions"')
    expect(markup).toContain('aria-label="Paste selection"')
    expect(markup).toContain('>Paste<')
    expect(markup).not.toContain('paste-special-control')
    expect(markup).toContain('>Cut<')
    expect(markup).toContain('>Copy<')
    expect(markup).not.toContain('>Colors<')
    expect(markup).toContain('>Fill<')
    expect(markup.indexOf('>Paste<')).toBeLessThan(markup.indexOf('>Fill<'))
    expect(markup).toContain('>Clear<')
    expect(markup.indexOf('>Fill<')).toBeLessThan(markup.indexOf('>Clear<'))
    expect(markup).toContain('while preserving colour and MC state (Del)')
    expect(markup).toContain('>Affects: All<')
    expect(markup).toContain('class="screen-affects-trigger"')
    expect(markup).not.toContain('>Pick<')
    expect(markup).toContain('aria-label="Screen cell CHAR colour"')
    expect(markup).toContain('aria-label="Screen cell multicolour"')
    expect(markup.indexOf('aria-label="Screen cell multicolour"')).toBeLessThan(
      markup.indexOf('aria-label="Screen cell CHAR colour"'),
    )
    expect(markup).toContain('>Graphics<')
    expect(markup.indexOf('aria-label="Screen cell CHAR colour"')).toBeLessThan(
      markup.indexOf('>Graphics<'),
    )
    expect(markup).not.toContain('aria-label="Pixel colour source"')
    expect(markup).not.toContain('>Hires<')
    expect(markup).not.toContain('>BG<')
    expect(markup).not.toContain('>Border<')
    expect(markup).not.toContain('>AUX<')
    expect(markup).not.toContain('type="range"')
    expect(markup).toContain('--screen-width:100%')
    expect(markup).toContain(
      'class="screen-canvas-frame" style="background-color:#4df0ff"',
    )
    expect(markup).toContain('Drag a selected')
  })
})
