import { describe, expect, it } from 'vitest'
import { linkSchema } from './link-schema'

describe('linkSchema', () => {
  it.each(['https://example.org', 'http://example.org/a?b=1#c', 'mailto:a@example.org', 'HTTPS://EXAMPLE.ORG'])(
    'accepts %s',
    async (url) => {
      await expect(linkSchema.validate({ url })).resolves.toEqual({ url })
    },
  )

  it('trims the url', async () => {
    await expect(linkSchema.validate({ url: '  https://example.org  ' })).resolves.toEqual({
      url: 'https://example.org',
    })
  })

  it('accepts an empty url, which removes the link', async () => {
    await expect(linkSchema.validate({ url: '' })).resolves.toEqual({ url: '' })
    await expect(linkSchema.validate({ url: '   ' })).resolves.toEqual({ url: '' })
  })

  it('defaults to an empty url', async () => {
    await expect(linkSchema.validate({})).resolves.toEqual({ url: '' })
  })

  it.each([
    'example.org',
    'ftp://example.org',
    'javascript:alert(1)',
    'https://',
    'mailto:',
    'https:// example.org',
    'see https://example.org',
    'https://example.org and more',
    'xhttps://example.org',
  ])('rejects %s with the url message', async (url) => {
    await expect(linkSchema.validate({ url })).rejects.toMatchObject({ message: { key: 'validation.url' } })
  })
})
