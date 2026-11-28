import { ObjectId, type Document } from 'mongodb'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { setupTestDb } from '../testing/test-app'
import { codecs } from './codecs'
import { FR_COLLATION } from './mongo'

// Round trip through a real MongoDB 4.0: what the codecs store must have the old server's BSON types.

const { db, collections } = setupTestDb()

const id = () => new ObjectId().toHexString()
const ON = '2024-03-01T05:00:00.000Z'
const timestamps = { createdOn: ON, modifiedOn: ON }

/** The BSON type of each field, as the old server stored it. */
const typesOf = (doc: Document) =>
  Object.fromEntries(
    Object.entries(doc).map(([key, value]) => [
      key,
      value instanceof ObjectId ? 'ObjectId' : value instanceof Date ? 'Date' : value === null ? 'null' : typeof value,
    ]),
  )

const store = async (name: string, doc: Document) => {
  await db.collection(name).insertOne(doc)
  return (await db.collection(name).findOne({ _id: doc._id as ObjectId }))!
}

describe('codecs', () => {
  it('ClientFile: dates, fullName stored and never sent, template fields kept', async () => {
    const entity = {
      id: id(),
      firstName: 'Léa',
      lastName: 'Tremblay',
      isArchived: false,
      clientTypeId: '2',
      acceptPublipostage: true,
      acceptPublipostageModifiedOn: ON,
      legacyField: 'kept',
      ...timestamps,
    }
    const raw = await store('ClientFile', codecs.clientFiles.toDb(entity))
    expect(typesOf(raw)).toMatchObject({
      _id: 'ObjectId',
      createdOn: 'Date',
      modifiedOn: 'Date',
      acceptPublipostageModifiedOn: 'Date',
      clientTypeId: 'string',
      fullName: 'string',
      legacyField: 'string',
    })
    expect(raw.fullName).toBe('Léa Tremblay')
    expect(codecs.clientFiles.fromDb(raw as never)).toEqual(entity)
  })

  it('ClientDocument: clientId an ObjectId for a MANDATORY template only, as received otherwise', async () => {
    const base = {
      formId: id(),
      ownerId: id(),
      authorName: 'Ann Lee',
      authorRole: 'INTER',
      status: 'COMPLETE' as const,
      documentDate: ON,
      values: {},
      isArchived: false,
      ...timestamps,
    }
    const linked = { ...base, id: id(), clientId: id() }
    const rawLinked = await store('ClientDocument', codecs.clientDocuments.toDb(linked, { clientLink: 'MANDATORY' }))
    expect(rawLinked.clientId).toBeInstanceOf(ObjectId)
    expect(codecs.clientDocuments.fromDb(rawLinked as never)).toEqual(linked)

    const unlinked = { ...base, id: id(), clientId: id() }
    const rawUnlinked = await store('ClientDocument', codecs.clientDocuments.toDb(unlinked, { clientLink: 'NO_LINK' }))
    expect(typeof rawUnlinked.clientId).toBe('string')
    expect(codecs.clientDocuments.fromDb(rawUnlinked as never)).toEqual(unlinked)

    const { clientId: _, ...withoutClient } = { ...base, id: id(), clientId: null }
    const rawWithout = await store(
      'ClientDocument',
      codecs.clientDocuments.toDb(withoutClient, { clientLink: 'NO_LINK' }),
    )
    expect(rawWithout).not.toHaveProperty('clientId')
  })

  it('ClientDocument: ids, dates and null client', async () => {
    const entity = {
      id: id(),
      formId: id(),
      clientId: null,
      ownerId: id(),
      intervenantId: id(),
      authorName: 'Ann Lee',
      authorRole: null,
      status: 'DRAFT' as const,
      documentDate: ON,
      values: { c1: 'text' },
      isArchived: false,
      ...timestamps,
    }
    const raw = await store('ClientDocument', codecs.clientDocuments.toDb(entity, { clientLink: 'MANDATORY' }))
    expect(typesOf(raw)).toEqual({
      _id: 'ObjectId',
      formId: 'ObjectId',
      clientId: 'null',
      ownerId: 'ObjectId',
      intervenantId: 'ObjectId',
      authorName: 'string',
      authorRole: 'null',
      status: 'string',
      documentDate: 'Date',
      values: 'object',
      isArchived: 'boolean',
      createdOn: 'Date',
      modifiedOn: 'Date',
    })
    expect(codecs.clientDocuments.fromDb(raw as never)).toEqual(entity)
  })

  it('UserAccount: passwordHash and fullName never sent', async () => {
    const entity = {
      id: id(),
      username: 'alee',
      firstName: 'Ann',
      lastName: 'Lee',
      organismRole: 'INTER',
      roles: ['ROLE_FORMS_MANAGER'],
      isArchived: false,
      ...timestamps,
    }
    // toDb does not produce passwordHash: an insert without it does not compile.
    expectTypeOf(codecs.userAccounts.toDb(entity)).not.toHaveProperty('passwordHash')
    expectTypeOf(codecs.userAccounts.toDb(entity)).toHaveProperty('fullName')
    const raw = await store('UserAccount', { ...codecs.userAccounts.toDb(entity), passwordHash: '$2a$08$hash' })
    expect(typesOf(raw)).toMatchObject({ _id: 'ObjectId', fullName: 'string', createdOn: 'Date', roles: 'object' })
    expect(codecs.userAccounts.fromDb(raw as never)).toEqual(entity)
  })

  it('FormTemplate: fields stored as sent, numeric strings included', async () => {
    const fields = [{ id: 'g1', controlType: 'grid', parentId: 'root', order: 0, columnCount: '2' }]
    const entity = {
      id: id(),
      name: 'Suivi',
      isArchived: false,
      clientLink: 'MANDATORY' as const,
      documentDate: 'SET_BY_USER' as const,
      documentStatus: 'USE_DRAFT' as const,
      documentDateLabels: { fr: 'Date', en: 'Date' },
      fields,
      ...timestamps,
    }
    const raw = await store('FormTemplate', codecs.formTemplates.toDb(entity))
    expect(raw.fields).toEqual(fields)
    expect(typesOf(raw)).toMatchObject({ _id: 'ObjectId', createdOn: 'Date' })
    expect(codecs.formTemplates.fromDb(raw as never)).toEqual(entity)
  })

  it('UploadedFile, ClientLink, ClientFeedSubscription, Notification, BlockedFile, FormShortcut: ids and dates', async () => {
    const cases = [
      {
        name: 'UploadedFile',
        codec: codecs.uploadedFiles,
        entity: {
          id: id(),
          clientId: id(),
          ownerId: id(),
          authorName: 'Ann Lee',
          authorRole: 'INTER',
          name: 'scan.pdf',
          uri: '/public/uploaded-files/abc/def/x.pdf',
          documentDate: ON,
          isArchived: false,
          ...timestamps,
        },
        objectIds: ['clientId', 'ownerId'],
        dates: ['documentDate'],
      },
      {
        name: 'ClientLink',
        codec: codecs.clientLinks,
        entity: { id: id(), clientId1: id(), clientId2: id(), ...timestamps },
        objectIds: ['clientId1', 'clientId2'],
        dates: [],
      },
      {
        name: 'ClientFeedSubscription',
        codec: codecs.clientFeedSubscriptions,
        entity: { id: id(), clientId: id(), userId: id(), fromDate: ON, isArchived: false, ...timestamps },
        objectIds: ['clientId', 'userId'],
        dates: ['fromDate'],
      },
      {
        name: 'Notification',
        codec: codecs.notifications,
        entity: {
          id: id(),
          type: 'CLIENT_LINK_CREATED' as const,
          clientId: id(),
          formId: id(),
          userId: id(),
          targetId: id(),
          isRead: false,
          isArchived: false,
          ...timestamps,
        },
        objectIds: ['clientId', 'formId', 'userId', 'targetId'],
        dates: [],
      },
      {
        name: 'BlockedFile',
        codec: codecs.blockedFiles,
        entity: { id: id(), userId: id(), clientId: id(), ...timestamps },
        objectIds: ['userId', 'clientId'],
        dates: [],
      },
      {
        name: 'FormShortcut',
        codec: codecs.formShortcuts,
        entity: {
          id: id(),
          formTemplateId: id(),
          labels: { fr: 'Note', en: 'Note' },
          isArchived: false,
          ...timestamps,
        },
        objectIds: ['formTemplateId'],
        dates: [],
      },
    ]
    for (const { name, codec, entity, objectIds, dates } of cases) {
      const toDb = codec.toDb as (entity: object) => Document
      const fromDb = codec.fromDb as (doc: Document) => object
      const raw = await store(name, toDb(entity))
      const types = typesOf(raw)
      for (const field of ['_id', ...objectIds]) expect(types[field], `${name}.${field}`).toBe('ObjectId')
      for (const field of ['createdOn', 'modifiedOn', ...dates]) expect(types[field], `${name}.${field}`).toBe('Date')
      expect(fromDb(raw), name).toEqual(entity)
    }
  })

  it('ListOption and DbRevision: numeric ids, appliedOn kept as a string', async () => {
    const option = { id: 201, value: 'INTER', listId: 'OrganismRole' as const, name: 'Intervenante' }
    const rawOption = await store('ListOption', codecs.listOptions.toDb(option))
    expect(rawOption._id).toBe(201)
    expect(codecs.listOptions.fromDb(rawOption as never)).toEqual(option)

    const revision = { id: 11, appliedOn: ON, description: 'Révision 11' }
    const rawRevision = await store('DbRevision', codecs.dbRevisions.toDb(revision))
    expect(typesOf(rawRevision)).toEqual({ _id: 'number', appliedOn: 'string', description: 'string' })
    expect(codecs.dbRevisions.fromDb(rawRevision as never)).toEqual(revision)
  })

  it('converts a patch for $set: only the given fields, fullName with both names', () => {
    expect(codecs.clientDocuments.toDb({ clientId: id(), modifiedOn: ON }, { clientLink: 'MANDATORY' })).toEqual({
      clientId: expect.any(ObjectId) as ObjectId,
      modifiedOn: new Date(ON),
    })
    expect(codecs.clientFiles.toDb({ isArchived: true })).toEqual({ isArchived: true })
    expect(codecs.clientFiles.toDb({ firstName: 'Ann', lastName: 'Lee' })).toEqual({
      firstName: 'Ann',
      lastName: 'Lee',
      fullName: 'Ann Lee',
    })
  })

  it('refuses to write one name without the other: fullName would go stale', () => {
    expect(() => codecs.clientFiles.toDb({ firstName: 'Ann' })).toThrow(/firstName and lastName together/)
    expect(() => codecs.userAccounts.toDb({ lastName: 'Lee' })).toThrow(/firstName and lastName together/)
  })

  it('finds and sorts names with the fr collation: case ignored, accents told apart', async () => {
    const names = ['Émile', 'eric', 'Zoé', 'Ève']
    await collections.listOptions.insertMany(
      names.map((name, index) => ({ _id: 900 + index, value: name, listId: 'OrganismRole' as const, name })),
    )
    const sorted = await collections.listOptions
      .find({ _id: { $gte: 900 } }, { collation: FR_COLLATION, sort: { name: 1 } })
      .toArray()
    expect(sorted.map((option) => option.name)).toEqual(['Émile', 'eric', 'Ève', 'Zoé'])
    const find = async (name: string) =>
      (await collections.listOptions.find({ name }, { collation: FR_COLLATION }).toArray()).map((option) => option.name)
    expect(await find('ÉMILE')).toEqual(['Émile'])
    expect(await find('emile')).toEqual([])
  })
})
