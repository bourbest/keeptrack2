import '@src/i18n/yup-locale'
import { describe, expect, it, vi } from 'vitest'
import { ValidationError } from 'yup'
import type { Client } from '@src/types/client'
import type { FormTemplate } from '@src/types/form-template'
import { getDocumentSchema } from './document-schema'

const template = (usesDraft: boolean) => ({ usesDraft }) as FormTemplate

const errorPaths = (requiresClient: boolean, input: object) => {
  try {
    getDocumentSchema(template(false), requiresClient).validateSync(input, { abortEarly: false })
    return []
  } catch (error) {
    if (!(error instanceof ValidationError)) throw error
    return error.inner.map((inner) => inner.path)
  }
}

describe('document schema', () => {
  it('defaults the status from the template drafts and the date to the browser day', () => {
    vi.useFakeTimers({ now: new Date(2024, 4, 6, 23, 30) })
    try {
      expect(getDocumentSchema(template(true)).getDefault()).toEqual({
        client: null,
        status: 'draft',
        documentDate: '2024-05-06',
      })
      expect(getDocumentSchema(template(false)).getDefault().status).toBe('complete')
    } finally {
      vi.useRealTimers()
    }
  })

  it('requires the client only when asked', () => {
    const values = { client: null, status: 'complete', documentDate: '2024-05-06' }
    expect(errorPaths(false, values)).toEqual([])
    expect(getDocumentSchema(template(false)).isValidSync(values)).toBe(true)
    expect(errorPaths(true, values)).toEqual(['client'])
    expect(errorPaths(true, { ...values, client: { id: 'c1' } as Client })).toEqual([])
  })

  it('rejects an unknown status and a malformed date', () => {
    expect(errorPaths(false, { client: null, status: 'x', documentDate: '2024-05-06' })).toEqual(['status'])
    expect(errorPaths(false, { client: null, status: 'draft', documentDate: 'nope' })).toEqual(['documentDate'])
    expect(errorPaths(false, { client: null, status: 'draft', documentDate: null })).toEqual(['documentDate'])
  })
})
