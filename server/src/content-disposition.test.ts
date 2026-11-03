import { describe, expect, it } from 'vitest'
import { attachment } from './content-disposition'

describe('attachment', () => {
  it('encodes the name as RFC 5987 (accents, spaces, quotes, parentheses, apostrophes)', () => {
    expect(attachment(`L'été "final" (v2)*.pdf`)).toBe(
      "attachment; filename*=UTF-8''L%27%C3%A9t%C3%A9%20%22final%22%20%28v2%29%2A.pdf",
    )
  })

  it('round-trips through the frontend’s decoding', () => {
    const name = 'Évaluation; 50 % ; a/b\\c.docx'
    const encoded = /filename\*=UTF-8''(.+)$/.exec(attachment(name))![1]
    expect(encoded).not.toMatch(/[;\s"]/)
    expect(decodeURIComponent(encoded)).toBe(name)
  })
})
