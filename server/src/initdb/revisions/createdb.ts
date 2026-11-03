import { ROLES } from '@keeptrack/shared/roles'
import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { hash } from 'bcryptjs'
import { type Db, ObjectId } from 'mongodb'
import { collectionsOf, type ListOptionDoc } from '../../db/collections'
import { clientFormData } from '../data/client-form'
import { evolutiveNoteData } from '../data/evolutive-note'
import type { Log, Revision } from '../revision'

// Revision 1 (old `tools/revisions/createdb.js`): indexes, list options, the `admin` account, the system forms.

/** Every role, in the old `values(AppRoles)` order. */
const ALL_ROLES = [ROLES.readContent, ROLES.access, ROLES.forms, ROLES.reports, ROLES.accounts]

export const INITIAL_LIST_OPTIONS: ListOptionDoc[] = [
  { _id: 201, value: 'INTER', listId: 'OrganismRole', name: 'Intervenante' },
  { _id: 202, value: 'BENEV', listId: 'OrganismRole', name: 'Bénévole' },
  { _id: 203, value: 'ADJ.ADM', listId: 'OrganismRole', name: 'Adjointe administrative' },
  { _id: 204, value: 'DIREC', listId: 'OrganismRole', name: 'Directrice' },

  {
    _id: 301,
    value: ROLES.readContent,
    listId: 'AppRole',
    name: 'Créer et modifier un dossier de participant',
  },
  { _id: 302, value: ROLES.forms, listId: 'AppRole', name: 'Gérer les formulaires' },
  { _id: 303, value: ROLES.reports, listId: 'AppRole', name: 'Consulter les rapports' },
  { _id: 304, value: ROLES.accounts, listId: 'AppRole', name: 'Administrer les comptes utilisateurs' },
]

const FR_COLLATION = { locale: 'fr', strength: 2 }

const createIndexes = async (db: Db, log: Log) => {
  log('creating index')
  await db.collection('ClientFile').createIndex({ fullName: 1 }, { collation: FR_COLLATION })
  await db.collection('ClientDocument').createIndex({ clientId: 1 })
  await db.collection('ClientDocument').createIndex({ intervenantId: 1 })
  await db.collection('UserAccount').createIndex({ username: 1 }, { unique: true })
  await db.collection('UserAccount').createIndex({ fullName: 1 })
  await db.collection('ClientFeedSubscription').createIndex({ userId: 1, clientId: 1 }, { unique: true })
  await db.collection('Notification').createIndex({ userId: 1, createdOn: -1, type: 1 })
  log('createIndexes done')
}

/** Upserts list options by `_id` (revisions 1, 8 and 11). */
export const upsertListOptions = async (db: Db, options: ListOptionDoc[]) => {
  const { listOptions } = collectionsOf(db)
  for (const option of options) await listOptions.replaceOne({ _id: option._id }, option, { upsert: true })
}

const initializeListOptions = async (db: Db, log: Log) => {
  log('init option list')
  await upsertListOptions(db, INITIAL_LIST_OPTIONS)
  log('init option list done')
}

const initializeAdminUser = async (db: Db, log: Log) => {
  log('initializing admin')
  const { userAccounts } = collectionsOf(db)
  if (await userAccounts.findOne({ username: 'admin' })) {
    log('user already exists')
  } else {
    log('creating user')
    const now = new Date()
    await userAccounts.insertOne({
      _id: new ObjectId(),
      username: 'admin',
      passwordHash: await hash('admin', 8),
      fullName: 'Administrateur',
      firstName: 'Administrateur',
      lastName: 'admin',
      isArchived: false,
      roles: [...ALL_ROLES],
      organismRole: null,
      createdOn: now,
      modifiedOn: now,
    })
  }
  log('initializeAdminUser done')
}

const createSystemForms = async (db: Db, log: Log) => {
  log('create system forms')
  const forms = db.collection('FormTemplate')
  let created = false
  for (const [id, data, label] of [
    [CLIENT_FORM_ID, clientFormData, 'client form'],
    [EVOLUTIVE_NOTE_FORM_ID, evolutiveNoteData, 'evolutive note form'],
  ] as const) {
    const _id = new ObjectId(id)
    if (await forms.findOne({ _id })) continue
    log(`Creating ${label}`)
    await forms.insertOne({ ...structuredClone(data), _id })
    created = true
  }
  if (!created) log('All form already exist')
}

export const createdb: Revision = {
  number: 1,
  description: 'Initial creation',
  apply: async (db, log) => {
    await createIndexes(db, log)
    await initializeListOptions(db, log)
    await initializeAdminUser(db, log)
    await createSystemForms(db, log)
  },
}
