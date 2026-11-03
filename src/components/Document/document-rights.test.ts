import type { Permission } from '@keeptrack/shared/roles'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { describe, expect, it } from 'vitest'
import { canEditDocument } from './document-rights'

const OTHER_FORM_ID = 'meeting'
const user = (permissions: Permission[]) => ({ id: 'me', permissions })
const manager = user(['clientFiles.access', 'clientFiles.readContent'])
const enterer = user([])

describe('canEditDocument', () => {
  it('leaves a completed evolution note to its author, whoever else asks', () => {
    const note = { formId: EVOLUTIVE_NOTE_FORM_ID, status: 'complete' as const }
    expect(canEditDocument({ ...note, ownerId: 'me' }, enterer)).toBe(true)
    expect(canEditDocument({ ...note, ownerId: 'someone' }, manager)).toBe(false)
  })

  it('lets a manager of client files change a draft note or any other document', () => {
    expect(canEditDocument({ formId: EVOLUTIVE_NOTE_FORM_ID, status: 'draft', ownerId: 'someone' }, manager)).toBe(true)
    expect(canEditDocument({ formId: OTHER_FORM_ID, status: 'complete', ownerId: 'someone' }, manager)).toBe(true)
  })

  it('limits an account without client files to what it wrote', () => {
    expect(canEditDocument({ formId: OTHER_FORM_ID, status: 'complete', ownerId: 'me' }, enterer)).toBe(true)
    expect(canEditDocument({ formId: OTHER_FORM_ID, status: 'draft', ownerId: 'someone' }, enterer)).toBe(false)
  })
})
