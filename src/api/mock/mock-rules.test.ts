import { validateTemplate, validateValues, ValidationError } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { describe, expect, it } from 'vitest'
import { deleteClients, purgeCandidates } from './effects'
import { seedFormTemplates } from './seed/form-templates'
import { createSeed } from './seed/seed'

const errorsOf = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    if (error instanceof ValidationError) return error.errors
    throw error
  }
  return undefined
}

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

  it('stores templates that pass the template validation, quirks of the old data included', () => {
    for (const template of seedFormTemplates) {
      expect(
        errorsOf(() => validateTemplate(template)),
        template.id,
      ).toBeUndefined()
    }
  })
})
