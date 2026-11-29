import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { toFormTemplate } from '@src/api/form-template-transform'
import { seedFormTemplates } from '@src/api/fixtures/form-templates'
import type { ClientDocument } from '@src/types/client-document'
import { parseDateOnly } from '@src/types/date-only'
import { describe, expect, it } from 'vitest'
import { getPrintSections } from './client-print'

const templates = seedFormTemplates.map(toFormTemplate)
const otherIds = templates.map((template) => template.id).filter((id) => id !== EVOLUTIVE_NOTE_FORM_ID)
const [formA, formB] = otherIds

const document = (id: string, formId: string, documentDate: string, createdOn = `${documentDate}T12:00:00Z`) =>
  ({
    id,
    formId,
    documentDate: parseDateOnly(documentDate),
    createdOn: new Date(createdOn),
  }) as ClientDocument

const ids = (documents: ClientDocument[]) => documents.map(({ id }) => id)

describe('getPrintSections', () => {
  it('sorts the notes apart, the most recent first', () => {
    const { notes, groups } = getPrintSections(
      [
        document('n1', EVOLUTIVE_NOTE_FORM_ID, '2026-01-10'),
        document('n2', EVOLUTIVE_NOTE_FORM_ID, '2026-03-01'),
        document('n3', EVOLUTIVE_NOTE_FORM_ID, '2026-01-10', '2026-01-12T09:00:00Z'),
      ],
      templates,
    )
    expect(ids(notes)).toEqual(['n2', 'n3', 'n1'])
    expect(groups).toEqual([])
  })

  it('groups the other documents by template, in the order of their most recent document', () => {
    const { notes, groups } = getPrintSections(
      [
        document('a1', formA, '2026-01-01'),
        document('b1', formB, '2026-02-01'),
        document('a2', formA, '2026-03-01'),
        document('b2', formB, '2026-01-15'),
      ],
      templates,
    )
    expect(notes).toEqual([])
    expect(groups.map(({ formId }) => formId)).toEqual([formA, formB])
    expect(groups.map((group) => ids(group.documents))).toEqual([
      ['a2', 'a1'],
      ['b1', 'b2'],
    ])
    expect(groups[0].template?.id).toBe(formA)
  })

  it('keeps a document whose template is not found, without its template', () => {
    const { groups } = getPrintSections([document('x', 'unknown', '2026-01-01')], templates)
    expect(groups).toEqual([
      { formId: 'unknown', template: undefined, documents: [expect.objectContaining({ id: 'x' })] },
    ])
  })
})
