import { base, en, Faker, fr, fr_CA } from '@faker-js/faker'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type {
  ClientDocumentDoc,
  ClientFeedSubscriptionDoc,
  ClientFileDoc,
  FormShortcutDoc,
  NotificationDoc,
} from '../../db/collections'
import type { Entity } from '../../db/convert'
import { ADMIN_ID } from './accounts'
import { meetingTemplate } from './form-templates'

// Minor cases and volume, as the old app left them in production (doc/plan/step-15.md, 15.7): a client file of 60
// documents (up to 58 on one file in production), most modified after their creation, an archived draft, a
// subscription whose `fromDate` precedes its `createdOn` (the old front sent today's UTC midnight), the same
// notification twice, notifications whose target never existed (a document, a link), and a shortcut to the evolution
// note's system template. Every name and text from a faker instance of its own (fixed seed): the global one, and so
// the rest of the seed, is left as it was.

const MINOR_SEED = 20261212
const DAY_MS = 86_400_000

/** The client file of 60 documents, followed by admin. */
export const VOLUME_CLIENT_ID = '6a1f0000000000000000f001'
/** Its evolution notes (the most recent first) and "Suivi de rencontre", all listed. */
export const VOLUME_NOTE_COUNT = 45
export const VOLUME_MEETING_COUNT = 15
/** A "Suivi de rencontre" by `noteAuthor`, created and notified twice to admin (the same type and target). */
export const VOLUME_DUPLICATED_ID = '6a1f0000000000000000f100'
/** A draft "Suivi de rencontre" by admin, archived: in no list, nor in admin's drafts. */
export const VOLUME_ARCHIVED_DRAFT_ID = '6a1f0000000000000000f101'
/** Admin's subscription to the file: `fromDate` the UTC midnight of its `createdOn`'s day. */
export const VOLUME_SUBSCRIPTION_ID = '6a1f0000000000000000f201'
/** The two identical notifications about `VOLUME_DUPLICATED_ID`. */
export const DUPLICATE_NOTIFICATION_IDS = ['6a1f0000000000000000f301', '6a1f0000000000000000f302']
/** A new evolution note that does not exist (deleted without its notification). */
export const MISSING_NOTE_NOTIFICATION_ID = '6a1f0000000000000000f303'
/** A new link that does not exist. */
export const MISSING_LINK_NOTIFICATION_ID = '6a1f0000000000000000f304'
export const MISSING_NOTE_ID = '6a1f0000000000000000f401'
export const MISSING_LINK_ID = '6a1f0000000000000000f402'
/** The quick entry of an evolution note ("Note rapide" / "Quick note"). */
export const NOTE_SHORTCUT_ID = '6a1f0000000000000000f501'

/** The listed documents' ids: notes `…f0nn` then meetings, the duplicated one among them. */
const listedId = (index: number) => `6a1f0000000000000000f0${String(index).padStart(2, '0')}`

type Author = Pick<Entity<ClientDocumentDoc>, 'ownerId' | 'authorName' | 'authorRole'>

const isoDay = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00:00.000Z`

/** The minor cases of `now`: by `author` (admin) and `noteAuthor` (another account), alternately. */
export const minorCases = (now: Date, { author, noteAuthor }: { author: Author; noteAuthor: Author }) => {
  const faker = new Faker({ locale: [fr_CA, fr, en, base] })
  faker.seed(MINOR_SEED)
  const daysBefore = (days: number, hours = 14) => new Date(now.getTime() - days * DAY_MS + hours * 3_600_000)
  const sex = faker.person.sexType()
  const firstName = faker.person.firstName(sex)
  const lastName = faker.person.lastName()
  const clientCreatedOn = daysBefore(900)

  const client: Entity<ClientFileDoc, 'fullName'> = {
    id: VOLUME_CLIENT_ID,
    isArchived: false,
    createdOn: clientCreatedOn.toISOString(),
    modifiedOn: daysBefore(20).toISOString(),
    acceptPublipostageModifiedOn: null,
    firstName,
    lastName,
    gender: sex === 'female' ? 'F' : 'M',
    clientTypeId: '1',
    pronoun: sex === 'female' ? '2' : '1',
    birthDate: isoDay(faker.date.birthdate({ min: 20, max: 70, mode: 'age', refDate: now })),
    originId: '1',
    notes: '',
    email: '',
    acceptPublipostage: false,
    mainPhoneNumber: { value: faker.helpers.replaceSymbols('418-###-####'), messageOption: '1' },
    alternatePhoneNumber: { value: '', messageOption: '' },
    address: {
      civicNumber: String(faker.number.int({ min: 1, max: 999 })),
      streetName: faker.location.street(),
      app: '',
      city: 'Québec',
      postalCode: 'G1R 2B5',
    },
  }

  const document = (
    id: string,
    daysAgo: number,
    formId: string,
    values: Record<string, unknown>,
    by: Author,
    { status = 'COMPLETE', isArchived = false }: Partial<Pick<ClientDocumentDoc, 'status' | 'isArchived'>> = {},
  ): Entity<ClientDocumentDoc> => {
    const createdOn = daysBefore(daysAgo)
    return {
      id,
      formId,
      clientId: VOLUME_CLIENT_ID,
      status,
      documentDate: isoDay(createdOn),
      values,
      ...by,
      isArchived,
      createdOn: createdOn.toISOString(),
      // Most saved again later, as production (197 documents): one in four never modified.
      modifiedOn: (daysAgo % 4 ? daysBefore(daysAgo - 2, 9) : createdOn).toISOString(),
    }
  }
  const html = () => `<p>${faker.lorem.sentence()}</p>`
  const meeting = () => ({
    c2: '',
    c3: '',
    c5: '1',
    c6: null,
    c8: '2',
    c9: [],
    c10: false,
    c12: '45',
    c13: '',
    c14: '',
    c15: '',
    c17: html(),
  })
  const byTurns = (index: number) => (index % 2 ? author : noteAuthor)

  // A note every 13 days from 5 days ago, a meeting every 37 days from 10 days ago (the duplicated one 3 days ago).
  const documents = [
    ...Array.from({ length: VOLUME_NOTE_COUNT }, (_, index) =>
      document(
        listedId(index),
        5 + index * 13,
        EVOLUTIVE_NOTE_FORM_ID,
        { minutes: String(15 + index), note: html() },
        byTurns(index),
      ),
    ),
    ...Array.from({ length: VOLUME_MEETING_COUNT }, (_, index) =>
      index === 0
        ? document(VOLUME_DUPLICATED_ID, 3, meetingTemplate.id, meeting(), noteAuthor)
        : document(listedId(VOLUME_NOTE_COUNT + index), 10 + index * 37, meetingTemplate.id, meeting(), byTurns(index)),
    ),
    document(VOLUME_ARCHIVED_DRAFT_ID, 40, meetingTemplate.id, meeting(), author, {
      status: 'DRAFT',
      isArchived: true,
    }),
  ]

  const subscribedOn = daysBefore(600)
  const subscription: Entity<ClientFeedSubscriptionDoc> = {
    id: VOLUME_SUBSCRIPTION_ID,
    clientId: VOLUME_CLIENT_ID,
    userId: ADMIN_ID,
    fromDate: isoDay(subscribedOn),
    isArchived: false,
    createdOn: subscribedOn.toISOString(),
    modifiedOn: subscribedOn.toISOString(),
  }

  const notifiedOn = daysBefore(3).toISOString()
  const notification = (
    id: string,
    type: NotificationDoc['type'],
    targetId: string,
    formId: string | null,
  ): Entity<NotificationDoc> => ({
    id,
    type,
    clientId: VOLUME_CLIENT_ID,
    formId,
    userId: ADMIN_ID,
    targetId,
    isRead: false,
    isArchived: false,
    createdOn: notifiedOn,
    modifiedOn: notifiedOn,
  })
  const notifications = [
    ...DUPLICATE_NOTIFICATION_IDS.map((id) =>
      notification(id, 'CLIENT_DOCUMENT_CREATED', VOLUME_DUPLICATED_ID, meetingTemplate.id),
    ),
    notification(MISSING_NOTE_NOTIFICATION_ID, 'CLIENT_DOCUMENT_CREATED', MISSING_NOTE_ID, EVOLUTIVE_NOTE_FORM_ID),
    notification(MISSING_LINK_NOTIFICATION_ID, 'CLIENT_LINK_CREATED', MISSING_LINK_ID, null),
  ]

  const shortcutOn = daysBefore(500).toISOString()
  const shortcut: Entity<FormShortcutDoc> = {
    id: NOTE_SHORTCUT_ID,
    formTemplateId: EVOLUTIVE_NOTE_FORM_ID,
    labels: { fr: 'Note rapide', en: 'Quick note' },
    isArchived: false,
    createdOn: shortcutOn,
    modifiedOn: shortcutOn,
  }

  return { client, documents, subscription, notifications, shortcut }
}
