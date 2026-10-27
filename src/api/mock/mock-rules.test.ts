import { describe, expect, it } from 'vitest'
import { CLIENT_FORM_ID } from '@src/types/form-template'
import { deleteClients, purgeCandidates } from './effects'
import { MockError } from './kit'
import { meetingTemplate } from './seed/form-templates'
import { createSeed } from './seed/seed'
import { validateTemplate, validateValues } from './validation'

const validMeeting = {
  c5: '1',
  c6: '2025-06-01',
  c8: '2',
  c9: ['1', '3'],
  c10: true,
  c12: '45',
  c17: '<p>Compte rendu</p>',
  c18: { civicNumber: '', streetName: '', app: '', city: '', postalCode: '' },
  c19: { L1: { col1: 'x' } },
}

const errorsOf = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    if (error instanceof MockError) return error.errors
    throw error
  }
  return undefined
}

describe('mock validation of document values', () => {
  it('accepts valid values and stores date fields as UTC midnight', () => {
    expect(validateValues(meetingTemplate, validMeeting).c6).toBe('2025-06-01T00:00:00.000Z')
  })

  it('rejects required, length, choice and date bound violations', () => {
    expect(
      errorsOf(() =>
        validateValues(
          meetingTemplate,
          { ...validMeeting, c5: '', c6: '2019-12-31', c8: '9', c12: '123456' },
          'values.',
        ),
      ),
    ).toEqual({
      'values.c5': 'required',
      'values.c6': 'isGte',
      'values.c8': 'oneOf',
      'values.c12': 'maxLength',
    })
  })

  it('accepts an archived choice already stored', () => {
    expect(errorsOf(() => validateValues(meetingTemplate, { ...validMeeting, c5: '3' }))).toBeUndefined()
  })

  it('checks the template structure', () => {
    expect(errorsOf(() => validateTemplate({ ...meetingTemplate, name: '' }))).toEqual({ name: 'required' })
    const fields = meetingTemplate.fields.map((node) =>
      node.id === 'c8' ? { ...node, choices: [{ id: '1', labels: { fr: 'A', en: 'A' } }] } : node,
    )
    expect(errorsOf(() => validateTemplate({ ...meetingTemplate, fields }))).toEqual({
      'fields.c8': 'commonErrors.notEnoughRows',
    })
  })
})

describe('mock server effects', () => {
  it('lists as purge candidates the files untouched for 7 years', () => {
    const db = createSeed()
    const candidates = purgeCandidates(db)
    expect(candidates.length).toBeGreaterThan(0)
    const limit = new Date()
    limit.setFullYear(limit.getFullYear() - 7)
    for (const candidate of candidates) expect(new Date(candidate.maxModificationDate) < limit).toBe(true)
    // Active and archived files alike.
    const archivedById = new Map(db.clients.map((client) => [client.id, client.isArchived]))
    expect(new Set(candidates.map((candidate) => archivedById.get(candidate.id)))).toEqual(new Set([true, false]))
  })

  it('deletes everything attached to a client', () => {
    const db = createSeed()
    const clientId = db.links[0].clientId1
    deleteClients(db, [clientId])
    expect(db.clients.some((client) => client.id === clientId)).toBe(false)
    for (const items of [db.documents, db.files, db.notifications, db.blockedFiles, db.subscriptions]) {
      expect(items.some((item) => item.clientId === clientId)).toBe(false)
    }
    expect(db.links.some((link) => link.clientId1 === clientId || link.clientId2 === clientId)).toBe(false)
  })

  it('seeds the notification cases: created then modified, archived and deleted targets', () => {
    const db = createSeed()
    const types = new Map<string, Set<string>>()
    for (const n of db.notifications) types.set(n.targetId, (types.get(n.targetId) ?? new Set()).add(n.type))
    expect(
      [...types.values()].some((set) => set.has('CLIENT_DOCUMENT_CREATED') && set.has('CLIENT_DOCUMENT_MODIFIED')),
    ).toBe(true)
    const archivedIds = new Set(db.documents.filter((d) => d.isArchived).map((d) => d.id))
    expect(db.notifications.some((n) => archivedIds.has(n.targetId))).toBe(true)
    const fileIds = new Set(db.files.map((f) => f.id))
    expect(db.notifications.some((n) => n.type === 'CLIENT_FILE_CREATED' && !fileIds.has(n.targetId))).toBe(true)
    // As on the server, the author of a change is not notified.
    const owners = new Map([...db.documents, ...db.files].map((target) => [target.id, target.ownerId]))
    expect(db.notifications.some((n) => owners.get(n.targetId) === n.userId)).toBe(false)
  })
})

describe('mock seed', () => {
  it('stores values that their template accepts, so that a seeded entry can be saved as is', () => {
    const db = createSeed()
    const templates = new Map(db.formTemplates.map((template) => [template.id, template]))
    for (const document of db.documents) {
      expect(
        errorsOf(() => validateValues(templates.get(document.formId)!, document.values)),
        document.id,
      ).toBeUndefined()
    }
    const clientTemplate = templates.get(CLIENT_FORM_ID)!
    for (const client of db.clients) {
      expect(
        errorsOf(() => validateValues(clientTemplate, { ...client })),
        client.id,
      ).toBeUndefined()
    }
  })
})
