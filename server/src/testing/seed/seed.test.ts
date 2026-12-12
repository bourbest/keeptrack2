import { validateTemplate, validateValues, ValidationError } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { compare } from 'bcryptjs'
import { ObjectId } from 'mongodb'
import { describe, expect, it } from 'vitest'
import { setupTestDb } from '../test-app'
import { SEED_PASSWORD } from './accounts'
import { REGISTRATION_FORM_ID, seedFormTemplates } from './form-templates'
import {
  LEGACY_ACCOUNT_IDS,
  LEGACY_AUTHOR_DOCUMENT_IDS,
  LEGACY_FORMER_NAME,
  LEGACY_NO_ROLE_ID,
  LEGACY_RENAMED_ID,
} from './legacy-accounts'
import { LEGACY_CLIENT_IDS, LEGACY_CLIENT_SERVER_ERRORS, LEGACY_DASHES_ID } from './legacy-clients'
import {
  LEGACY_DOCUMENT_IDS,
  LEGACY_FALSE_RADIO_ID,
  LEGACY_MISSING_FIELDS_ID,
  LEGACY_SERVER_ERRORS,
} from './legacy-documents'
import {
  LEGACY_ARCHIVED_TEMPLATE_ID,
  LEGACY_ORPHAN_DATE_NOTE_ID,
  LEGACY_TEMPLATE_DOCUMENT_IDS,
  LEGACY_TEMPLATE_ID,
  LEGACY_TEMPLATE_NAME,
  LEGACY_TEMPLATE_SERVER_ERRORS,
  legacyTemplates,
  REPEATED_NODE_ID,
} from './legacy-templates'
import { LONG_INPUT, LONG_NEXT_STEPS, LONG_REPORT, LONG_TEXT_DOCUMENT_IDS, LONG_TEXT_MEETING_ID } from './long-texts'
import { DUPLICATE_NOTIFICATION_IDS, NOTE_SHORTCUT_ID, VOLUME_ARCHIVED_DRAFT_ID, VOLUME_CLIENT_ID } from './minor-cases'
import { createSeed, loadSeed, seedEntities } from './seed'
import { TIMED_AFTERNOON_ID, TIMED_DOCUMENT_IDS } from './timed-documents'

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
    const refused = new Set([...LEGACY_DOCUMENT_IDS, ...LEGACY_TEMPLATE_DOCUMENT_IDS])
    for (const document of seed.documents.filter(({ id }) => !refused.has(id))) {
      expect(
        errorsOf(() => validateValues(templates.get(document.formId)!, document.values)),
        document.id,
      ).toBeUndefined()
    }
    const clientTemplate = templates.get(CLIENT_FORM_ID)!
    for (const client of seed.clients.filter(({ id }) => !LEGACY_CLIENT_IDS.includes(id))) {
      expect(
        errorsOf(() => validateValues(clientTemplate, { ...client })),
        client.id,
      ).toBeUndefined()
    }
  })

  it('stores legacy documents that the old rules refuse on their faulty fields only', () => {
    const seed = seedEntities(NOW)
    const templates = new Map(seed.formTemplates.map((template) => [template.id, template]))
    const legacy = seed.documents.filter(({ id }) => LEGACY_DOCUMENT_IDS.includes(id))
    expect(legacy.map(({ id }) => id)).toEqual(LEGACY_DOCUMENT_IDS)
    for (const document of legacy) {
      expect(
        errorsOf(() => validateValues(templates.get(document.formId)!, document.values)),
        document.id,
      ).toEqual(LEGACY_SERVER_ERRORS[document.id])
    }
  })

  it('stores legacy client files that the old rules refuse on the missing pronoun only, after the drawn ones', () => {
    const seed = seedEntities(NOW)
    const clientTemplate = seed.formTemplates.find(({ id }) => id === CLIENT_FORM_ID)!
    const legacy = seed.clients.slice(-LEGACY_CLIENT_IDS.length)
    expect(legacy.map(({ id }) => id)).toEqual(LEGACY_CLIENT_IDS)
    for (const client of legacy) {
      expect(client).not.toHaveProperty('pronoun')
      expect(client).not.toHaveProperty('acceptPublipostageModifiedOn')
      expect(
        errorsOf(() => validateValues(clientTemplate, { ...client })),
        client.id,
      ).toEqual(LEGACY_CLIENT_SERVER_ERRORS[client.id])
    }
  })

  it('stores a legacy birth date with its time, as a Date', async () => {
    const seed = await createSeed(NOW)
    const client = seed.clientFiles.find(({ _id }) => _id.toHexString() === LEGACY_DASHES_ID)!
    expect(client.birthDate).toEqual(new Date('1984-03-10T05:00:00.000Z'))
    expect(client.fullName).toBe('Marie-Ève Gagnon-Roy')
    expect(client).not.toHaveProperty('notes')
  })

  it('stores the legacy shapes as the old server did: an unknown key holding a Date, titles as empty strings', async () => {
    const seed = await createSeed(NOW)
    const valuesOf = (id: string) => seed.clientDocuments.find(({ _id }) => _id.toHexString() === id)!.values
    expect(valuesOf(LEGACY_FALSE_RADIO_ID)).toMatchObject({
      c2: '',
      c3: '',
      c5: ['2'],
      c8: false,
      c22: expect.any(Date) as Date,
    })
    expect(Object.keys(valuesOf(LEGACY_MISSING_FIELDS_ID)).toSorted()).toEqual(['c17', 'c2', 'c3', 'c5'])
  })

  it('stores days with the time the old app kept, as Dates: the document day and a date value', async () => {
    const seed = await createSeed(NOW)
    const timed = seed.clientDocuments.filter(({ _id }) => TIMED_DOCUMENT_IDS.includes(_id.toHexString()))
    expect(timed).toHaveLength(TIMED_DOCUMENT_IDS.length)
    expect(new Set(timed.map(({ clientId }) => String(clientId))).size).toBe(1)
    const afternoon = timed.find(({ _id }) => _id.toHexString() === TIMED_AFTERNOON_ID)!
    expect(afternoon.documentDate).toEqual(new Date('2019-06-14T20:45:00.000Z'))
    expect(afternoon.values.c6).toEqual(new Date('2024-06-14T04:00:00.000Z'))
  })

  it('stores the legacy templates and their documents after every drawn one, on a file of their own', () => {
    const seed = seedEntities(NOW)
    expect(seed.formTemplates.slice(-legacyTemplates.length)).toEqual(legacyTemplates)
    const templates = new Map(seed.formTemplates.map((template) => [template.id, template]))
    const legacy = seed.documents.slice(
      -LEGACY_TEMPLATE_DOCUMENT_IDS.length - LONG_TEXT_DOCUMENT_IDS.length - LEGACY_AUTHOR_DOCUMENT_IDS.length,
      -LONG_TEXT_DOCUMENT_IDS.length - LEGACY_AUTHOR_DOCUMENT_IDS.length,
    )
    expect(legacy.map(({ id }) => id)).toEqual(LEGACY_TEMPLATE_DOCUMENT_IDS)
    for (const document of legacy) {
      expect(
        errorsOf(() => validateValues(templates.get(document.formId)!, document.values)),
        document.id,
      ).toEqual(LEGACY_TEMPLATE_SERVER_ERRORS[document.id])
    }
    const [clientId] = new Set(legacy.map((document) => document.clientId))
    expect(seed.documents.filter((document) => document.clientId === clientId)).toEqual(legacy)
    expect(seed.links.some((link) => [link.clientId1, link.clientId2].includes(clientId!))).toBe(false)
    expect(seed.subscriptions.some((subscription) => subscription.clientId === clientId)).toBe(false)
    expect(seed.blockedFiles.some((blocked) => blocked.clientId === clientId)).toBe(false)
  })

  it('stores the long texts after every drawn document, valid, on a file of their own', () => {
    const seed = seedEntities(NOW)
    const long = seed.documents.slice(
      -LONG_TEXT_DOCUMENT_IDS.length - LEGACY_AUTHOR_DOCUMENT_IDS.length,
      -LEGACY_AUTHOR_DOCUMENT_IDS.length,
    )
    expect(long.map(({ id }) => id)).toEqual(LONG_TEXT_DOCUMENT_IDS)
    const [clientId] = new Set(long.map((document) => document.clientId))
    expect(seed.documents.filter((document) => document.clientId === clientId)).toEqual(long)
    expect(seed.links.some((link) => [link.clientId1, link.clientId2].includes(clientId!))).toBe(false)
    expect(seed.subscriptions.some((subscription) => subscription.clientId === clientId)).toBe(false)
    expect(seed.blockedFiles.some((blocked) => blocked.clientId === clientId)).toBe(false)
  })

  it('stores the long texts in the shapes of production: lines, 255 characters, Quill HTML of about 4800', async () => {
    const seed = await createSeed(NOW)
    const valuesOf = (id: string) => seed.clientDocuments.find(({ _id }) => _id.toHexString() === id)!.values
    const meeting = valuesOf(LONG_TEXT_MEETING_ID)
    expect(meeting.c15).toBe(LONG_NEXT_STEPS)
    expect(LONG_NEXT_STEPS.length).toBeGreaterThan(700)
    expect(LONG_NEXT_STEPS.length).toBeLessThanOrEqual(721)
    expect(LONG_NEXT_STEPS).toContain('\n\n')
    expect(meeting.c14).toContain('\n')
    expect(meeting.c17).toBe(LONG_REPORT)
    expect(LONG_REPORT.length).toBeGreaterThan(4700)
    expect(LONG_REPORT.length).toBeLessThanOrEqual(4813)
    for (const shape of ['<p><br></p>', '<strong>', '<em>', '<u>', '<strong><u>', '<p>\t', '\t\t', '  ']) {
      expect(LONG_REPORT, shape).toContain(shape)
    }
    expect(LONG_INPUT).toHaveLength(255)
    expect(LONG_INPUT).not.toContain('\n')
  })

  it('stores the documents of the legacy authors last, valid, on a file of their own', () => {
    const seed = seedEntities(NOW)
    const legacy = seed.documents.slice(-LEGACY_AUTHOR_DOCUMENT_IDS.length)
    expect(legacy.map(({ id }) => id)).toEqual(LEGACY_AUTHOR_DOCUMENT_IDS)
    const [clientId] = new Set(legacy.map((document) => document.clientId))
    expect(seed.documents.filter((document) => document.clientId === clientId)).toEqual(legacy)
    expect(seed.files.some((file) => file.clientId === clientId)).toBe(false)
    expect(seed.links.some((link) => [link.clientId1, link.clientId2].includes(clientId!))).toBe(false)
    expect(seed.subscriptions.some((subscription) => subscription.clientId === clientId)).toBe(false)
    expect(seed.blockedFiles.some((blocked) => blocked.clientId === clientId)).toBe(false)
    expect(seed.accounts.slice(-LEGACY_ACCOUNT_IDS.length).map(({ id }) => id)).toEqual(LEGACY_ACCOUNT_IDS)
  })

  it('stores the legacy accounts as production has them: old hash, null or empty email, no role, stale fullName', async () => {
    const seed = await createSeed(NOW)
    const account = (id: string) => seed.userAccounts.find(({ _id }) => _id.toHexString() === id)!
    const renamed = account(LEGACY_RENAMED_ID)
    const noRole = account(LEGACY_NO_ROLE_ID)
    for (const legacy of [renamed, noRole]) {
      expect(legacy.passwordHash).toMatch(/^\$2a\$08\$/)
      expect(await compare(SEED_PASSWORD, legacy.passwordHash)).toBe(true)
    }
    expect(renamed).toMatchObject({ email: null, fullName: LEGACY_FORMER_NAME, firstName: 'Gisèle', lastName: 'Côté' })
    expect(noRole).toMatchObject({ email: '', organismRole: null, fullName: 'Réjean Fortin' })
    const documents = seed.clientDocuments.filter(({ ownerId }) => LEGACY_ACCOUNT_IDS.includes(ownerId.toHexString()))
    expect(documents.map(({ authorName, authorRole }) => [authorName, authorRole])).toEqual([
      [LEGACY_FORMER_NAME, 'INTER'],
      ['Réjean Fortin', null],
      ['Réjean Fortin', null],
    ])
  })

  it('stores the legacy template shapes: string header levels, a repeated id, no order, choice values, same names', async () => {
    const seed = await createSeed(NOW)
    const stored = (id: string) => seed.formTemplates.find(({ _id }) => _id.toHexString() === id)!
    const legacy = stored(LEGACY_TEMPLATE_ID)
    expect(legacy.fields.length).toBeGreaterThan(274)
    expect(legacy.isSystem).toBe(false)
    expect(legacy.createdOn).toBeInstanceOf(Date)
    expect(legacy.fields.filter((node) => node.controlType === 'title').map((node) => node.headerLevel)).toEqual([
      '2',
      '3',
      '4',
      1,
    ])
    const repeated = legacy.fields.filter((node) => node.id === REPEATED_NODE_ID)
    expect(repeated.map((node) => node.controlType)).toEqual(['checkbox', 'radio-list'])
    expect(repeated[1]).not.toHaveProperty('order')
    expect(legacy.fields.some((node) => (node.choices as { value?: string }[] | undefined)?.[0]?.value === '')).toBe(
      true,
    )
    expect(stored(LEGACY_ARCHIVED_TEMPLATE_ID)).toMatchObject({ name: LEGACY_TEMPLATE_NAME, isArchived: true })
    expect(legacy.name).toBe(LEGACY_TEMPLATE_NAME)
    const note = seed.clientDocuments.find(({ _id }) => _id.toHexString() === LEGACY_ORPHAN_DATE_NOTE_ID)!
    expect(note.values.c3).toBeInstanceOf(Date)
  })

  it('stores templates that pass the template validation, quirks of the old data included', () => {
    for (const template of [...seedFormTemplates, ...legacyTemplates]) {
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

  it('seeds the minor cases on a file of their own: 60 documents and an archived draft, duplicates, missing targets', () => {
    const seed = seedEntities(NOW)
    const documents = seed.documents.filter((d) => d.clientId === VOLUME_CLIENT_ID)
    expect(documents).toHaveLength(61)
    expect(documents.filter((d) => d.isArchived).map(({ id, status }) => [id, status])).toEqual([
      [VOLUME_ARCHIVED_DRAFT_ID, 'DRAFT'],
    ])
    expect(documents.filter((d) => d.modifiedOn > d.createdOn).length).toBeGreaterThan(30)
    expect(seed.links.some((link) => [link.clientId1, link.clientId2].includes(VOLUME_CLIENT_ID))).toBe(false)
    const subscriptions = seed.subscriptions.filter((s) => s.clientId === VOLUME_CLIENT_ID)
    expect(subscriptions).toHaveLength(1)
    expect(subscriptions[0].fromDate < subscriptions[0].createdOn).toBe(true)
    const notifications = seed.notifications.filter((n) => n.clientId === VOLUME_CLIENT_ID)
    const [first, second] = notifications.filter((n) => DUPLICATE_NOTIFICATION_IDS.includes(n.id))
    expect({ ...first, id: '' }).toEqual({ ...second, id: '' })
    const targetIds = new Set([...seed.documents, ...seed.links].map(({ id }) => id))
    expect(notifications.filter((n) => !targetIds.has(n.targetId)).map(({ type }) => type)).toEqual([
      'CLIENT_DOCUMENT_CREATED',
      'CLIENT_LINK_CREATED',
    ])
    expect(seed.formShortcuts.find((s) => s.id === NOTE_SHORTCUT_ID)?.formTemplateId).toBe(EVOLUTIVE_NOTE_FORM_ID)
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
