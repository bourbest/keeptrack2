import { validateTemplate, validateValues, ValidationError } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { compare } from 'bcryptjs'
import { ObjectId } from 'mongodb'
import { describe, expect, it } from 'vitest'
import { setupTestDb } from '../test-app'
import { SEED_PASSWORD } from './accounts'
import { REGISTRATION_FORM_ID, seedFormTemplates } from './form-templates'
import { createSeed, loadSeed, seedEntities } from './seed'

const NOW = new Date('2026-10-25T12:00:00.000Z')

const errorsOf = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    if (error instanceof ValidationError) return error.errors
    throw error
  }
  return undefined
}

describe('seed', () => {
  it('is reproducible: the same entities for the same date', () => {
    expect(seedEntities(NOW)).toEqual(seedEntities(NOW))
  })

  it('stores values that their template accepts, so that a seeded entry can be saved as is', () => {
    const seed = seedEntities(NOW)
    const templates = new Map(seed.formTemplates.map((template) => [template.id, template]))
    for (const document of seed.documents) {
      expect(
        errorsOf(() => validateValues(templates.get(document.formId)!, document.values)),
        document.id,
      ).toBeUndefined()
    }
    const clientTemplate = templates.get(CLIENT_FORM_ID)!
    for (const client of seed.clients) {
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

  it('holds purge candidates, archived and active', () => {
    const limit = new Date(NOW)
    limit.setFullYear(limit.getFullYear() - 7)
    const { clients } = seedEntities(NOW)
    const candidates = clients.filter((client) => new Date(client.modifiedOn) < limit)
    expect(new Set(candidates.map((client) => client.isArchived))).toEqual(new Set([true, false]))
  })

  it('seeds the notification cases: created then modified, archived and deleted targets', () => {
    const seed = seedEntities(NOW)
    const types = new Map<string, Set<string>>()
    for (const n of seed.notifications) types.set(n.targetId, (types.get(n.targetId) ?? new Set()).add(n.type))
    expect(
      [...types.values()].some((set) => set.has('CLIENT_DOCUMENT_CREATED') && set.has('CLIENT_DOCUMENT_MODIFIED')),
    ).toBe(true)
    const archivedIds = new Set(seed.documents.filter((d) => d.isArchived).map((d) => d.id))
    expect(seed.notifications.some((n) => archivedIds.has(n.targetId))).toBe(true)
    const fileIds = new Set(seed.files.map((f) => f.id))
    expect(seed.notifications.some((n) => n.type === 'CLIENT_FILE_CREATED' && !fileIds.has(n.targetId))).toBe(true)
    // As on the server, the author of a change is not notified.
    const owners = new Map([...seed.documents, ...seed.files].map((target) => [target.id, target.ownerId]))
    expect(seed.notifications.some((n) => owners.get(n.targetId) === n.userId)).toBe(false)
  })

  it('stores what the old server stores: ObjectId, Date, fullName, clientId by clientLink, hashed passwords', async () => {
    const seed = await createSeed(NOW)
    const [client] = seed.clientFiles
    expect(client._id).toBeInstanceOf(ObjectId)
    expect(client.createdOn).toBeInstanceOf(Date)
    expect(client.fullName).toBe(`${client.firstName} ${client.lastName}`)
    const note = seed.clientDocuments.find((document) => document.formId.toHexString() === EVOLUTIVE_NOTE_FORM_ID)!
    expect(note.clientId).toBeInstanceOf(ObjectId)
    const registration = seed.clientDocuments.find(
      (document) => document.formId.toHexString() === REGISTRATION_FORM_ID,
    )!
    expect(registration.clientId).toBeNull()
    const clientForm = seed.formTemplates.find((template) => template._id.toHexString() === CLIENT_FORM_ID)!
    expect(clientForm).not.toHaveProperty('createdOn')
    for (const account of seed.userAccounts) {
      expect(account).not.toHaveProperty('passwordChangedOn')
      expect(await compare(SEED_PASSWORD, account.passwordHash)).toBe(true)
    }
  })

  describe('loadSeed', () => {
    const { collections } = setupTestDb()

    it('replaces the seeded collections, DbRevision untouched, again and again', async () => {
      const seed = await createSeed(NOW)
      await collections.clientFiles.insertOne({ ...seed.clientFiles[0], _id: new ObjectId() })
      await collections.dbRevisions.insertOne({ _id: 11, appliedOn: NOW.toISOString(), description: 'kept' })
      await loadSeed(collections, seed)
      await loadSeed(collections, seed)
      expect(await collections.clientFiles.countDocuments()).toBe(seed.clientFiles.length)
      expect(await collections.userAccounts.countDocuments()).toBe(seed.userAccounts.length)
      expect(await collections.dbRevisions.countDocuments()).toBe(1)
    })
  })
})
