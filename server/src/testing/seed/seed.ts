import { fakerFR_CA as faker } from '@faker-js/faker'
import type { StoredNode } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { Collection } from 'mongodb'
import { passwordFields } from '../../auth/passwords'
import { codecs } from '../../db/codecs'
import type {
  ClientDocumentDoc,
  ClientFeedSubscriptionDoc,
  ClientFileDoc,
  ClientLinkDoc,
  Collections,
  NotificationDoc,
  UploadedFileDoc,
} from '../../db/collections'
import { type Entity, valuesToDb } from '../../db/convert'
import { ADMIN_ID, INTERVENANT_ID, SAISIE_ID, type SeedAccount, seedAccounts, seedListOptions } from './accounts'
import { meetingTemplate, registrationTemplate, type SeedTemplate, seedFormTemplates } from './form-templates'
import { legacyAccounts, legacyAccountStorage, legacyAuthorDocuments } from './legacy-accounts'
import { legacyClients } from './legacy-clients'
import { legacyDocuments } from './legacy-documents'
import { legacyTemplateDocuments, legacyTemplates } from './legacy-templates'
import { longTextDocuments } from './long-texts'
import { minorCases } from './minor-cases'
import { timedDocuments } from './timed-documents'

// Fictitious data, reproducible: a fixed faker seed, dates relative to `now`. Written as the API sends it (string ids,
// ISO dates), then stored by the server's codecs (`createSeed`). Dev and E2E only: nothing in src/ imports it.

type SeedClient = Entity<ClientFileDoc, 'fullName'>
type SeedDocument = Entity<ClientDocumentDoc>
type SeedFile = Entity<UploadedFileDoc>
type SeedLink = Entity<ClientLinkDoc>
type SeedSubscription = Entity<ClientFeedSubscriptionDoc>
type SeedNotification = Entity<NotificationDoc>

const SEED = 20261025
const CLIENT_COUNT = 150
/**
 * A purge candidate left active (the purge takes both). Late in the list: the first active clients get documents,
 * links, blocks and subscriptions, which would make it recent.
 */
const ACTIVE_PURGEABLE_INDEX = 140
const DAY_MS = 86_400_000
/** The active client file holding the legacy documents: past the 70 that get documents, linked to none. */
const LEGACY_CLIENT_INDEX = 70
/** The active client file holding the documents dated with a time: past the 80 that links take, followed by none. */
const TIMED_CLIENT_INDEX = 81
/** The active client file holding the documents on the legacy templates: past the links, followed by none. */
const LEGACY_TEMPLATE_CLIENT_INDEX = 83
/** The active client file holding the documents with long texts: past the links, followed by none. */
const LONG_TEXT_CLIENT_INDEX = 85
/** The active client file holding the documents of the legacy authors: past the links, followed by none. */
const LEGACY_AUTHOR_CLIENT_INDEX = 87

const iso = (date: Date) => date.toISOString()

/** UTC midnight, as the old server stores days. */
const isoDay = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00:00.000Z`

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS)

const pick = <T>(items: readonly T[]) => faker.helpers.arrayElement(items)

const activeChoiceIds = (node: StoredNode) =>
  ((node.choices ?? []) as { id: string; isArchived?: boolean }[]).filter((c) => !c.isArchived).map((c) => c.id)

const fakePhone = () => faker.helpers.replaceSymbols('418-###-####')

// The letters in use in a Canadian postal code (the form rejects D, F, I, O, Q, U).
const POSTAL_LETTERS = 'ABCEGHJKLMNPRSTVWXYZ'.split('')
const fakePostalCode = () => {
  const letter = () => pick(POSTAL_LETTERS)
  const digit = () => String(faker.number.int(9))
  return `G${digit()}${letter()} ${digit()}${letter()}${digit()}`
}

const fakeAddress = () => ({
  civicNumber: String(faker.number.int({ min: 1, max: 9999 })),
  streetName: faker.location.street(),
  app: faker.datatype.boolean(0.3) ? String(faker.number.int({ min: 1, max: 30 })) : '',
  city: pick(['Québec', 'Lévis', 'Lévis', 'Saint-Augustin-de-Desmaures', 'Beauport']),
  postalCode: fakePostalCode(),
})

const fakeHtml = () =>
  faker.helpers
    .multiple(() => `<p>${faker.lorem.sentences({ min: 1, max: 3 })}</p>`, { count: { min: 1, max: 3 } })
    .join('')

/**
 * A text input's value within its `maxLength`. The short inputs ("Durée (min)", "Nombre de personnes") hold a number of
 * two draws, as many as the two words of the others: the rest of the seed (ids, names, counts) stays as it was.
 */
const fakeInput = (node: StoredNode) => {
  if (node.id === 'minutes') return String(faker.number.int({ min: 10, max: 120 }))
  if (Number(node.maxLength ?? Infinity) > 5) return faker.lorem.words(2)
  return String(faker.number.int({ min: 0, max: 1 }) * 60 + faker.number.int({ min: 10, max: 59 }))
}

/** Values of a document for every modeled field of `template`, as stored (dates as UTC midnight timestamps). */
const fakeValues = (template: SeedTemplate, now: Date): Record<string, unknown> => {
  const values: Record<string, unknown> = {}
  for (const node of template.fields) {
    switch (node.controlType) {
      case 'input':
        values[node.id] = fakeInput(node)
        break
      case 'textarea':
        values[node.id] = faker.datatype.boolean(0.8) ? faker.lorem.sentence() : ''
        break
      case 'rich-text':
        values[node.id] = fakeHtml()
        break
      case 'checkbox':
        values[node.id] = faker.datatype.boolean()
        break
      case 'checkbox-list':
        values[node.id] = faker.helpers.arrayElements(activeChoiceIds(node), { min: 0, max: 2 })
        break
      case 'radio-list':
      case 'combobox':
        values[node.id] = pick(activeChoiceIds(node))
        break
      case 'date':
        values[node.id] = faker.datatype.boolean(0.7) ? isoDay(faker.date.soon({ days: 60, refDate: now })) : null
        break
      case 'address':
        values[node.id] = fakeAddress()
        break
      case 'table': {
        const columns = node.columns as { id: string }[]
        const lines = node.lines as { id: string }[]
        values[node.id] = Object.fromEntries(
          lines.map((line) => [
            line.id,
            Object.fromEntries(columns.map((c) => [c.id, faker.helpers.maybe(() => 'x') ?? ''])),
          ]),
        )
        break
      }
    }
  }
  return values
}

const fakeClient = (now: Date, index: number): SeedClient => {
  const sex = faker.person.sexType()
  const firstName = faker.person.firstName(sex)
  const lastName = faker.person.lastName()
  // A few files untouched for more than 7 years: purge candidates, all archived but one.
  const isPurgeable = index % 19 === 7
  const createdOn = isPurgeable
    ? daysBefore(now, faker.number.int({ min: 8 * 365, max: 10 * 365 }))
    : daysBefore(now, faker.number.int({ min: 1, max: 5 * 365 }))
  const modifiedOn = isPurgeable ? createdOn : faker.date.between({ from: createdOn, to: now })
  const acceptPublipostage = faker.datatype.boolean()
  return {
    id: faker.database.mongodbObjectId(),
    isArchived: (isPurgeable && index !== ACTIVE_PURGEABLE_INDEX) || index % 13 === 5,
    createdOn: iso(createdOn),
    modifiedOn: iso(modifiedOn),
    acceptPublipostageModifiedOn: acceptPublipostage ? iso(createdOn) : null,
    firstName,
    lastName,
    gender: sex === 'female' ? 'F' : 'M',
    clientTypeId: pick(['1', '1', '1', '2', '3']),
    pronoun: sex === 'female' ? pick(['2', '2', '3']) : pick(['1', '1', '3']),
    birthDate: faker.datatype.boolean(0.85)
      ? isoDay(faker.date.birthdate({ min: 16, max: 85, mode: 'age', refDate: now }))
      : null,
    originId: pick(['1', '2', '']),
    notes: faker.datatype.boolean(0.4) ? fakeHtml() : '',
    email: faker.datatype.boolean(0.7) ? faker.internet.email({ firstName, lastName }).toLowerCase() : '',
    acceptPublipostage,
    mainPhoneNumber: { value: fakePhone(), messageOption: pick(['1', '2', '3']) },
    alternatePhoneNumber: faker.datatype.boolean(0.3)
      ? { value: fakePhone(), messageOption: pick(['1', '2', '3']) }
      : { value: '', messageOption: '' },
    address: fakeAddress(),
    // Fields the organism added to the client template (`c18` grid).
    ...(faker.datatype.boolean(0.6) && { c19: pick(['1', '1', '2', '3']), c20: faker.person.fullName() }),
  }
}

const authorOf = (account: SeedAccount) => ({
  ownerId: account.id,
  authorName: `${account.firstName} ${account.lastName}`,
  authorRole: account.organismRole,
})

/** The seed's entities, as the API would send them. */
export const seedEntities = (now = new Date()) => {
  faker.seed(SEED)
  const authors = seedAccounts.filter((a) => [ADMIN_ID, INTERVENANT_ID, SAISIE_ID].includes(a.id))
  const clients = Array.from({ length: CLIENT_COUNT }, (_, index) => fakeClient(now, index))
  const activeClients = clients.filter((client) => !client.isArchived)
  const documents: SeedDocument[] = []
  const files: SeedFile[] = []

  const addDocument = (template: SeedTemplate, clientId: string | null, from: Date, status?: 'DRAFT') => {
    const createdOn = faker.date.between({ from, to: now })
    documents.push({
      id: faker.database.mongodbObjectId(),
      formId: template.id,
      clientId,
      status:
        status ?? (template.documentStatus === 'USE_DRAFT' && faker.datatype.boolean(0.15) ? 'DRAFT' : 'COMPLETE'),
      documentDate: isoDay(
        template.documentDate === 'SET_BY_USER' ? faker.date.recent({ days: 5, refDate: createdOn }) : createdOn,
      ),
      values: fakeValues(template, now),
      ...authorOf(pick(authors)),
      isArchived: false,
      createdOn: iso(createdOn),
      modifiedOn: iso(createdOn),
    })
  }

  const evolutiveNote = seedFormTemplates.find((t) => t.id === EVOLUTIVE_NOTE_FORM_ID)!
  for (const client of activeClients.slice(0, 70)) {
    const from = new Date(client.createdOn)
    faker.helpers.multiple(() => addDocument(evolutiveNote, client.id, from), { count: { min: 1, max: 5 } })
    if (faker.datatype.boolean(0.4)) addDocument(meetingTemplate, client.id, from)
    if (faker.datatype.boolean(0.3)) {
      faker.helpers.multiple(
        () => {
          const createdOn = faker.date.between({ from, to: now })
          const id = faker.database.mongodbObjectId()
          files.push({
            id,
            clientId: client.id,
            name: `${faker.system.commonFileName(pick(['pdf', 'docx', 'jpg']))}`,
            uri: `/public/uploaded-files/${id.slice(-3)}/${id.slice(-6, -3)}/${id}.pdf`,
            documentDate: isoDay(createdOn),
            ...authorOf(pick(authors)),
            isArchived: false,
            createdOn: iso(createdOn),
            modifiedOn: iso(createdOn),
          })
        },
        { count: { min: 1, max: 3 } },
      )
    }
  }
  // Drafts of the main profiles, for "my incomplete documents".
  const [admin, intervenant] = authors
  for (const [author, client] of [
    [admin, activeClients[1]],
    [admin, activeClients[2]],
    [intervenant, activeClients[3]],
  ] as const) {
    addDocument(evolutiveNote, client.id, new Date(client.createdOn), 'DRAFT')
    Object.assign(documents.at(-1)!, authorOf(author))
  }
  // Quick entries without client.
  faker.helpers.multiple(() => addDocument(registrationTemplate, null, daysBefore(now, 400)), { count: 12 })

  const links: SeedLink[] = faker.helpers.multiple(
    () => {
      const [client1, client2] = faker.helpers.arrayElements(activeClients.slice(0, 80), 2)
      const createdOn = iso(faker.date.recent({ days: 300, refDate: now }))
      return {
        id: faker.database.mongodbObjectId(),
        clientId1: client1.id,
        clientId2: client2.id,
        createdOn,
        modifiedOn: createdOn,
      }
    },
    { count: 20 },
  )
  const uniqueLinks = links.filter(
    (link, index) =>
      links.findIndex(
        (other) => new Set([other.clientId1, other.clientId2, link.clientId1, link.clientId2]).size === 2,
      ) === index,
  )

  const subscribe = (userId: string, clientIds: string[]): SeedSubscription[] =>
    clientIds.map((clientId) => {
      const createdOn = iso(daysBefore(now, faker.number.int({ min: 30, max: 400 })))
      return {
        id: faker.database.mongodbObjectId(),
        clientId,
        userId,
        fromDate: createdOn,
        isArchived: false,
        createdOn,
        modifiedOn: createdOn,
      }
    })
  const subscriptions = [
    ...subscribe(
      ADMIN_ID,
      activeClients.slice(0, 12).map((c) => c.id),
    ),
    ...subscribe(
      INTERVENANT_ID,
      activeClients.slice(5, 11).map((c) => c.id),
    ),
  ]

  // Unread events by others on the clients admin follows.
  const followed = new Set(subscriptions.filter((s) => s.userId === ADMIN_ID).map((s) => s.clientId))
  const notification = (
    type: NotificationDoc['type'],
    clientId: string,
    targetId: string,
    formId: string | null,
  ): SeedNotification => {
    const createdOn = iso(faker.date.recent({ days: 20, refDate: now }))
    return {
      id: faker.database.mongodbObjectId(),
      type,
      clientId,
      formId,
      userId: ADMIN_ID,
      targetId,
      isRead: false,
      isArchived: false,
      createdOn,
      modifiedOn: createdOn,
    }
  }
  const notifications = [
    ...documents
      .filter((d) => d.clientId && followed.has(d.clientId) && d.ownerId !== ADMIN_ID)
      .slice(0, 12)
      .map((d, i) =>
        notification(i % 3 ? 'CLIENT_DOCUMENT_CREATED' : 'CLIENT_DOCUMENT_MODIFIED', d.clientId!, d.id, d.formId),
      ),
    ...files
      .filter((f) => followed.has(f.clientId) && f.ownerId !== ADMIN_ID)
      .map((f) => notification('CLIENT_FILE_CREATED', f.clientId, f.id, null)),
    ...uniqueLinks
      .filter((l) => followed.has(l.clientId1))
      .map((l) => notification('CLIENT_LINK_CREATED', l.clientId1, l.id, null)),
  ]

  const blockedOn = iso(daysBefore(now, 100))
  const blockedFiles = activeClients.slice(20, 23).map((client) => ({
    id: faker.database.mongodbObjectId(),
    userId: INTERVENANT_ID,
    clientId: client.id,
    createdOn: blockedOn,
    modifiedOn: blockedOn,
  }))

  const shortcutOn = iso(daysBefore(now, 200))
  const formShortcuts = [
    { template: registrationTemplate, fr: 'Inscription', en: 'Registration' },
    { template: meetingTemplate, fr: 'Rencontre', en: 'Meeting' },
  ].map(({ template, fr, en }) => ({
    id: faker.database.mongodbObjectId(),
    formTemplateId: template.id,
    labels: { fr, en },
    isArchived: false,
    createdOn: shortcutOn,
    modifiedOn: shortcutOn,
  }))

  // Notification cases (step 7), last so that the data above keeps its ids. A note created then modified counts once,
  // as new; orphans: an archived document, a deleted file (their badges clear when the client's lists load).
  const firstCreated = notifications.find((n) => n.type === 'CLIENT_DOCUMENT_CREATED')!
  notifications.push(
    notification('CLIENT_DOCUMENT_MODIFIED', firstCreated.clientId, firstCreated.targetId, firstCreated.formId),
  )
  const notified = new Set(notifications.map((n) => n.targetId))
  const archived = documents.find(
    (d) => d.clientId && followed.has(d.clientId) && d.ownerId !== ADMIN_ID && !notified.has(d.id),
  )!
  archived.isArchived = true
  notifications.push(notification('CLIENT_DOCUMENT_MODIFIED', archived.clientId!, archived.id, archived.formId))
  notifications.push(notification('CLIENT_FILE_CREATED', firstCreated.clientId, faker.database.mongodbObjectId(), null))
  // Drafts of the account without client files: one quick entry, one on a client file.
  const saisie = seedAccounts.find((account) => account.id === SAISIE_ID)!
  for (const [template, clientId] of [
    [registrationTemplate, null],
    [meetingTemplate, activeClients[4].id],
  ] as const) {
    addDocument(template, clientId, daysBefore(now, 30), 'DRAFT')
    Object.assign(documents.at(-1)!, authorOf(saisie))
  }
  // Minor cases and volume (step 15.7): a faker of their own, on a client file of their own, before the other step 15
  // documents and client files (which their tests find at the end).
  const minor = minorCases(now, { author: authorOf(admin), noteAuthor: authorOf(intervenant) })
  // Documents as the old app stored them (step 15), on a file without other documents.
  documents.push(
    ...minor.documents,
    ...legacyDocuments(
      activeClients[LEGACY_CLIENT_INDEX].id,
      { author: authorOf(admin), noteAuthor: authorOf(intervenant) },
      now,
    ),
    ...timedDocuments(activeClients[TIMED_CLIENT_INDEX].id, {
      author: authorOf(admin),
      draftAuthor: authorOf(intervenant),
    }),
    ...legacyTemplateDocuments(activeClients[LEGACY_TEMPLATE_CLIENT_INDEX].id, authorOf(admin), now),
    ...longTextDocuments(activeClients[LONG_TEXT_CLIENT_INDEX].id, authorOf(admin), now),
    ...legacyAuthorDocuments(activeClients[LEGACY_AUTHOR_CLIENT_INDEX].id, now),
  )
  // Client files as the old app stored them (step 15), active, without documents, links nor subscriptions.
  clients.push(minor.client, ...legacyClients(now))
  subscriptions.push(minor.subscription)
  notifications.push(...minor.notifications)
  formShortcuts.push(minor.shortcut)

  return {
    formTemplates: structuredClone([...seedFormTemplates, ...legacyTemplates]),
    clients,
    documents,
    files,
    links: uniqueLinks,
    subscriptions,
    notifications,
    accounts: structuredClone([...seedAccounts, ...legacyAccounts]),
    blockedFiles,
    formShortcuts,
    listOptions: structuredClone(seedListOptions),
  }
}

/** The collections the seed fills; `DbRevision` stays as initdb wrote it. */
export type SeededCollection = Exclude<keyof Collections, 'dbRevisions'>

type DocOf<C> = C extends Collection<infer Doc> ? Doc : never

/** The stored documents of each seeded collection. */
export type SeedDocuments = { [K in SeededCollection]: DocOf<Collections[K]>[] }

/**
 * The client form as initdb (and production) store it: without `createdOn` / `modifiedOn`, which the other seed
 * templates have.
 */
const storedTemplate = (template: SeedTemplate) => {
  if (template.id !== CLIENT_FORM_ID) return codecs.formTemplates.toDb(template)
  const { createdOn: _created, modifiedOn: _modified, ...clientForm } = template
  return codecs.formTemplates.toDb(clientForm)
}

/**
 * The seed as the old server stores it, through the server's codecs: ObjectId, Date, `fullName`, template values
 * (`date` fields), a document's `clientId` by its template's `clientLink`, one bcrypt hash per distinct password. The
 * accounts have no `passwordChangedOn`, as the accounts production has: a session outlives every later reset.
 */
export const createSeed = async (now = new Date()): Promise<SeedDocuments> => {
  const seed = seedEntities(now)
  const templates = new Map(seed.formTemplates.map((template) => [template.id, template]))
  const templateOf = (id: string) => {
    const template = templates.get(id)
    if (!template) throw new Error(`seed: unknown template ${id}`)
    return template
  }
  const clientForm = templateOf(CLIENT_FORM_ID)
  const hashes = new Map<string, Promise<string>>()
  const hashOf = (password: string) => {
    if (!hashes.has(password))
      hashes.set(
        password,
        passwordFields(password).then(({ passwordHash }) => passwordHash),
      )
    return hashes.get(password)!
  }

  return {
    formTemplates: seed.formTemplates.map(storedTemplate),
    clientFiles: seed.clients.map((client) => codecs.clientFiles.toDb(valuesToDb(clientForm.fields, client))),
    clientDocuments: seed.documents.map((document) => {
      const template = templateOf(document.formId)
      return codecs.clientDocuments.toDb(
        { ...document, values: valuesToDb(template.fields, document.values) },
        template,
      )
    }),
    uploadedFiles: seed.files.map((file) => codecs.uploadedFiles.toDb(file)),
    clientLinks: seed.links.map((link) => codecs.clientLinks.toDb(link)),
    clientFeedSubscriptions: seed.subscriptions.map((subscription) =>
      codecs.clientFeedSubscriptions.toDb(subscription),
    ),
    notifications: seed.notifications.map((notification) => codecs.notifications.toDb(notification)),
    userAccounts: await Promise.all(
      seed.accounts.map(async ({ password, ...account }) => ({
        ...codecs.userAccounts.toDb(account),
        passwordHash: await hashOf(password),
        // A legacy account (step 15): its old server's hash, a stale `fullName`.
        ...legacyAccountStorage[account.id],
      })),
    ),
    blockedFiles: seed.blockedFiles.map((blocked) => codecs.blockedFiles.toDb(blocked)),
    formShortcuts: seed.formShortcuts.map((shortcut) => codecs.formShortcuts.toDb(shortcut)),
    listOptions: seed.listOptions.map((option) => codecs.listOptions.toDb(option)),
  }
}

/**
 * Replaces every seeded collection's documents with `seed`'s (indexes kept). The same `seed` serves every call:
 * `insertMany` adds nothing to documents that have their `_id`.
 */
export const loadSeed = async (collections: Collections, seed: SeedDocuments) => {
  await Promise.all(
    (Object.keys(seed) as SeededCollection[]).map(async (name) => {
      const collection = collections[name]
      await collection.deleteMany({})
      if (seed[name].length) await collection.insertMany(seed[name] as never[])
    }),
  )
}
