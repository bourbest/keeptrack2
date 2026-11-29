// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from './sanitize-html'

describe('sanitizeHtml', () => {
  it('keeps formatting and drops scripts and handlers', () => {
    expect(sanitizeHtml('<p onclick="x()">Texte <strong>gras</strong></p><script>alert(1)</script>')).toBe(
      '<p>Texte <strong>gras</strong></p>',
    )
  })
})
