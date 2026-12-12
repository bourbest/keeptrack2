import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { compare } from 'bcryptjs'
import { type Document, ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it } from 'vitest'
import { setupTestDb } from '../testing/test-app'
import { REVISIONS, runInitDb } from './initdb'
import { revision6 } from './revisions/revision6'
import { revision7 } from './revisions/revision7'

const { db, collections } = setupTestDb()

beforeEach(async () => {
  await db.dropDatabase()
})

/** Every collection: its documents and its indexes. */
const snapshot = async () => {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name).sort()
  return Promise.all(
    names.map(async (name) => ({
      name,
      documents: await db.collection(name).find({}).sort({ _id: 1 }).toArray(),
      indexes: await db.collection(name).indexes(),
    })),
  )
}

const indexesOf = async (name: string) =>
  (await db.collection(name).indexes()).map(({ key, unique, collation }) => ({
    key,
    ...(unique && { unique }),
    ...(collation && { collation: { locale: collation.locale, strength: collation.strength } }),
  }))

const fieldsOf = (form: Document | null) => (form?.fields ?? []) as Document[]
const fieldOf = (form: Document | null, id: string) => fieldsOf(form).find((field) => field.id === id)

describe('initdb', () => {
  it('creates a new database: revisions 1 to 13', async () => {
    expect(await runInitDb(db)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])

    const revisions = await collections.dbRevisions.find({}).sort({ _id: 1 }).toArray()
    expect(revisions.map(({ _id, description }) => ({ _id, description }))).toEqual(
      REVISIONS.map(({ number, description }) => ({ _id: number, description })),
    )
    for (const { appliedOn } of revisions) expect(appliedOn).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/)

    expect(await collections.listOptions.find({}).sort({ _id: 1 }).toArray()).toEqual([
      { _id: 201, value: 'INTER', listId: 'OrganismRole', name: 'Intervenante' },
      { _id: 202, value: 'BENEV', listId: 'OrganismRole', name: 'Bénévole' },
      { _id: 203, value: 'ADJ.ADM', listId: 'OrganismRole', name: 'Adjointe administrative' },
      { _id: 204, value: 'DIREC', listId: 'OrganismRole', name: 'Directrice' },
      { _id: 205, value: 'STAG', listId: 'OrganismRole', name: 'Stagiaire' },
      { _id: 206, value: 'NUTRI', listId: 'OrganismRole', name: 'Nutritionniste' },
      { _id: 207, value: 'EEC', listId: 'OrganismRole', name: 'EEC' },
      { _id: 208, value: 'OTHER', listId: 'OrganismRole', name: 'Autre' },
      {
        _id: 301,
        value: 'canInteractWithClient',
        listId: 'AppRole',
        name: 'Consulter les notes et documents dans les dossiers clients',
      },
      { _id: 302, value: 'formsManager', listId: 'AppRole', name: 'Gérer les formulaires' },
      { _id: 303, value: 'statsProducer', listId: 'AppRole', name: 'Consulter les rapports' },
      { _id: 304, value: 'usersManager', listId: 'AppRole', name: 'Administrer les comptes utilisateurs' },
      { _id: 305, value: 'canCreateClientFiles', listId: 'AppRole', name: 'Créer des dossiers clients' },
    ])

    const clientForm = await db.collection('FormTemplate').findOne({ _id: new ObjectId(CLIENT_FORM_ID) })
    expect(clientForm).toMatchObject({
      name: 'Participant',
      isSystem: true,
      clientLink: 'NO_LINK',
      documentDate: 'USE_CREATION_DATE',
      documentStatus: 'NO_DRAFT',
    })
    expect(fieldsOf(clientForm)).toHaveLength(24)
    expect(fieldOf(clientForm, 'clientTypeId')).toMatchObject({ controlType: 'combobox', order: 2.5, parentId: 'c1' })
    expect(fieldOf(clientForm, 'pronoun')).toMatchObject({ controlType: 'radio-list', order: 2.5, parentId: 'c1' })
    expect(fieldOf(clientForm, 'notes')).toMatchObject({ controlType: 'rich-text' })
    expect(fieldOf(clientForm, 'address')).toMatchObject({ labels: { fr: 'adresse', en: 'address' } })
    expect(fieldOf(clientForm, 'gender')).toMatchObject({ lockChoiceValues: false, lockRequired: false })
    expect(fieldOf(clientForm, 'c1')).toMatchObject({ columnCount: '2' })

    const note = await db.collection('FormTemplate').findOne({ _id: new ObjectId(EVOLUTIVE_NOTE_FORM_ID) })
    expect(note).toMatchObject({
      name: 'Note évolutive',
      clientLink: 'MANDATORY',
      // As the old data file: strings and a stray `id`.
      createdOn: '2019-02-17T02:52:34.712Z',
      id: EVOLUTIVE_NOTE_FORM_ID,
    })
    expect(fieldOf(note, 'note')).toMatchObject({ controlType: 'rich-text', minHeight: '600' })
    expect(await db.collection('FormTemplate').countDocuments()).toBe(2)

    // Whole forms, key order included, checked by hand against the old `tools/*-data.js` plus revisions 2 (template
    // properties, address labels), 4 (notes in rich text, `clientTypeId` appended), 7 (gender unlocked) and 10
    // (`pronoun` appended); the evolution note is untouched by the revisions.
    const { _id: clientFormId, ...clientFormStored } = clientForm!
    const { _id: noteId, ...noteStored } = note!
    expect([clientFormId.toHexString(), noteId.toHexString()]).toEqual([CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID])
    await expect(JSON.stringify(clientFormStored, null, 2)).toMatchFileSnapshot('__snapshots__/client-form.json')
    await expect(JSON.stringify(noteStored, null, 2)).toMatchFileSnapshot('__snapshots__/evolutive-note.json')

    const id = { key: { _id: 1 } }
    expect(await indexesOf('ClientFile')).toEqual([
      id,
      { key: { fullName: 1 }, collation: { locale: 'fr', strength: 2 } },
    ])
    expect(await indexesOf('ClientDocument')).toEqual([id, { key: { clientId: 1 } }, { key: { intervenantId: 1 } }])
    expect(await indexesOf('UserAccount')).toEqual([
      id,
      { key: { username: 1 }, unique: true },
      { key: { fullName: 1 } },
    ])
    expect(await indexesOf('ClientFeedSubscription')).toEqual([id, { key: { userId: 1, clientId: 1 }, unique: true }])
    expect(await indexesOf('Notification')).toEqual([id, { key: { userId: 1, createdOn: -1, type: 1 } }])
    expect(await indexesOf('UploadedFile')).toEqual([id, { key: { clientId: 1 } }])
    expect(await indexesOf('ClientFileLink')).toEqual([id, { key: { clientId1: 1 } }, { key: { clientId2: 1 } }])
    expect(await indexesOf('BlockedFile')).toEqual([id, { key: { userId: 1 } }])

    const accounts = await collections.userAccounts.find({}).toArray()
    expect(accounts).toHaveLength(1)
    const [admin] = accounts
    expect(admin).toMatchObject({
      username: 'admin',
      fullName: 'Administrateur',
      firstName: 'Administrateur',
      lastName: 'admin',
      isArchived: false,
      roles: ['canInteractWithClient', 'canCreateClientFiles', 'formsManager', 'statsProducer', 'usersManager'],
      organismRole: null,
    })
    expect(admin.createdOn).toBeInstanceOf(Date)
    expect(admin.passwordHash).toMatch(/^\$2b\$08\$/)
    expect(await compare('admin', admin.passwordHash)).toBe(true)
  })

  it('changes nothing on a second run', async () => {
    await runInitDb(db)
    const before = await snapshot()
    expect(await runInitDb(db)).toEqual([])
    expect(await snapshot()).toEqual(before)
  })

  it('writes nothing on a database at the last revision', async () => {
    await collections.dbRevisions.insertMany(
      REVISIONS.map(({ number, description }) => ({ _id: number, appliedOn: '2021-05-01T12:00:00.000Z', description })),
    )
    const before = await snapshot()
    expect(await runInitDb(db)).toEqual([])
    expect(await snapshot()).toEqual(before)
    expect(before.map(({ name }) => name)).toEqual(['DbRevision'])
  })

  it('applies the revisions above the current one only', async () => {
    await collections.dbRevisions.insertMany(
      REVISIONS.filter(({ number }) => number <= 9).map(({ number, description }) => ({
        _id: number,
        appliedOn: '2020-01-01T00:00:00.000Z',
        description,
      })),
    )
    // Revision 10 needs the client form, as on a database created by revision 1.
    await db
      .collection('FormTemplate')
      .insertOne({ _id: new ObjectId(CLIENT_FORM_ID), name: 'Participant', fields: [] })
    expect(await runInitDb(db)).toEqual([10, 11, 12, 13])
    expect(await collections.listOptions.find({}).toArray()).toEqual([
      { _id: 208, value: 'OTHER', listId: 'OrganismRole', name: 'Autre' },
    ])
    expect(await collections.userAccounts.countDocuments()).toBe(0)
  })

  it('revision 12: renames the client type of a production client form', async () => {
    await collections.dbRevisions.insertMany(
      REVISIONS.filter(({ number }) => number <= 11).map(({ number, description }) => ({
        _id: number,
        appliedOn: '2021-05-01T12:00:00.000Z',
        description,
      })),
    )
    const other = { id: 'firstName', labels: { fr: 'Prénom', en: 'First name' } }
    await db.collection('FormTemplate').insertOne({
      _id: new ObjectId(CLIENT_FORM_ID),
      name: 'Participant',
      fields: [other, { id: 'clientTypeId', labels: { fr: 'Type de client', en: 'Client type' }, order: 2.5 }],
    })

    expect(await runInitDb(db)).toEqual([12, 13])
    expect((await db.collection('FormTemplate').findOne({}))?.fields).toEqual([
      other,
      { id: 'clientTypeId', labels: { fr: 'Type de participant', en: 'Participant type' }, order: 2.5 },
    ])
  })
})

// Revisions 6 and 7 reshape production templates (absent elsewhere, skipped): checked on fictitious look-alikes.
describe('revisions 6 and 7 on production templates', () => {
  const node = (id: string, controlType = 'checkbox', extra: Document = {}) => ({
    id,
    controlType,
    labels: { fr: id, en: id },
    parentId: 'c0',
    ...extra,
  })
  const noop = () => {}

  it('revision 6: checkboxes to radio lists, priority reshaped', async () => {
    const formId = new ObjectId('5ced9e5b4c12c021cc481dae')
    await db.collection('FormTemplate').insertOne({
      _id: formId,
      name: 'Suivi',
      fields: [node('c5'), node('c18', 'grid'), node('c21'), node('c22'), node('c23')],
    })
    const documentId = new ObjectId()
    await db
      .collection('ClientDocument')
      .insertOne({ _id: documentId, formId, values: { c5: ['1'], c22: ['1'], c9: 'x' } })

    await revision6.apply(db, noop)

    const form = await db.collection('FormTemplate').findOne({ _id: formId })
    expect(fieldOf(form, 'c5')).toMatchObject({ controlType: 'radio-list' })
    expect(fieldOf(form, 'c21')).toMatchObject({ controlType: 'paragraph', labels: { fr: '<b>c21</b>' } })
    expect(fieldOf(form, 'c31')).toMatchObject({ controlType: 'radio-list', parentId: 'c18', required: true })
    const document = await db.collection('ClientDocument').findOne({ _id: documentId })
    expect(document?.values).toEqual({ c5: '1', c9: 'x', c31: '2' })
  })

  it('revisions 6 and 7: presence', async () => {
    const formId = new ObjectId('5ceea3b147f13c1bc4aae5f0')
    const presence = [5, 10, 15, 20, 25, 30, 35]
    const absence = [7, 11, 16, 21, 26, 31, 36]
    const missing = [8, 12, 17, 22, 27, 32, 37]
    await db.collection('FormTemplate').insertOne({
      _id: formId,
      name: 'Présences',
      fields: [6, ...presence, ...absence, ...missing].map((number) => node(`c${number}`)),
    })
    const values: Document = { c6: ['1'] }
    for (const [index, number] of presence.entries()) values[`c${number}`] = index === 0
    for (const [index, number] of absence.entries())
      values[`c${number}`] = index === 2 ? ['2'] : index === 1 ? ['1'] : []
    for (const number of missing) values[`c${number}`] = []
    const documentId = new ObjectId()
    await db.collection('ClientDocument').insertOne({ _id: documentId, formId, values })

    await revision6.apply(db, noop)
    await revision7.apply(db, noop)

    const form = await db.collection('FormTemplate').findOne({ _id: formId })
    expect(fieldsOf(form).map(({ id }) => id as string)).toEqual([...presence.map((number) => `c${number}`), 'c8'])
    expect(fieldOf(form, 'c5')).toMatchObject({ controlType: 'radio-list', labels: { fr: 'Présence' }, required: true })
    expect(fieldOf(form, 'c8')).toEqual({ columnCount: '2', id: 'c8', controlType: 'grid', order: 2, parentId: 'c0' })
    const document = await db.collection('ClientDocument').findOne({ _id: documentId })
    // c10 was absent and called ('2'), then revision 7 reads c6 ('1'): absent and called again.
    expect(document?.values).toEqual({ c5: '1', c10: '2', c15: '3', c20: false, c25: false, c30: false, c35: false })
  })

  it('skips the templates a database does not have', async () => {
    await revision6.apply(db, noop)
    expect(await db.collection('FormTemplate').countDocuments()).toBe(0)
  })
})
