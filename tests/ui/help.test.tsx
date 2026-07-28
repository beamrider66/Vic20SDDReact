import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  HelpButton,
} from '../../src/ui/Help'
import { HELP_MARKDOWN, HelpDialog } from '../../src/ui/HelpDialog'

describe('workspace help', () => {
  it('puts Getting started first in the durable Markdown guide', () => {
    const firstSection = HELP_MARKDOWN.match(/^## .+$/m)?.[0]

    expect(firstSection).toBe('## Getting started')
    expect(HELP_MARKDOWN).toContain('## Screen editor')
    expect(HELP_MARKDOWN).toContain('## Character editor')
    expect(HELP_MARKDOWN).toContain('## Bitmap editor')
    expect(HELP_MARKDOWN).toContain('## Troubleshooting')
    expect(HELP_MARKDOWN.toLowerCase()).not.toContain('deferred')
  })

  it('renders the guide as structured help content', () => {
    const markup = renderToStaticMarkup(<HelpDialog onClose={() => undefined} />)

    expect(markup).toContain('aria-labelledby="help-dialog-title"')
    expect(markup).toContain('<h1>Vic 20 Screen Designer help</h1>')
    expect(markup).toContain('<h2>Getting started</h2>')
    expect(markup.indexOf('<h2>Getting started</h2>')).toBeLessThan(
      markup.indexOf('<h2>The VIC-20 model</h2>'),
    )
    expect(markup).toContain('>Close<')
  })

  it('exposes Help as a top-toolbar dialog button', () => {
    const markup = renderToStaticMarkup(<HelpButton />)

    expect(markup).toContain('aria-haspopup="dialog"')
    expect(markup).toContain('>Help<')
  })
})
