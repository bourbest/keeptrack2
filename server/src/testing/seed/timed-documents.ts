import { fakerFR_CA as faker } from '@faker-js/faker'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { ClientDocumentDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'
import { meetingTemplate } from './form-templates'

// Days stored with a time, as the old app left them (doc/plan/step-15.md, 15.2): its date picker and its `new Date()`
// default kept the time of day, so a `documentDate` falls between 12 h and 21 h UTC (8 h to 17 h in Montreal), and a
// date value typed in Montreal is its local midnight (04 h UTC in summer, 05 h in winter). The app reads a stored
// timestamp's UTC day, as the old app's lists, print and report did. Fixed days in 2019, like the real data: no other
// seed document is that old. Every text fictitious.

/** "Suivi de rencontre" of June 14, 2019 at 16 h 45 in Montreal (20 h 45 UTC); "Prochain suivi" at summer midnight. */
export const TIMED_AFTERNOON_ID = '6a1f0000000000000000b001'
/** "Suivi de rencontre" of March 8, 2019 at noon in Montreal (17 h UTC); "Prochain suivi" at winter midnight. */
export const TIMED_NOON_ID = '6a1f0000000000000000b002'
/** A note of June 14, 2019 at 19 h 30 in Montreal (23 h 30 UTC): the same day either way. */
export const TIMED_UTC_EVENING_NOTE_ID = '6a1f0000000000000000b003'
/** A note of June 14, 2019 at 23 h 30 in Montreal (June 15, 3 h 30 UTC): June 15, its UTC day, as the old lists. */
export const TIMED_LOCAL_NIGHT_NOTE_ID = '6a1f0000000000000000b004'
/** A draft note by `draftAuthor` (the dashboard), June 14, 2019 at 16 h 45 in Montreal. */
export const TIMED_DRAFT_NOTE_ID = '6a1f0000000000000000b005'

export const TIMED_DOCUMENT_IDS = [
  TIMED_AFTERNOON_ID,
  TIMED_NOON_ID,
  TIMED_UTC_EVENING_NOTE_ID,
  TIMED_LOCAL_NIGHT_NOTE_ID,
  TIMED_DRAFT_NOTE_ID,
]

type Author = Pick<Entity<ClientDocumentDoc>, 'ownerId' | 'authorName' | 'authorRole'>

/**
 * The timed documents of `clientId`, by `author` (the draft by `draftAuthor`). Drawn after the rest of the seed: its
 * names and contents stay. Valid by today's rules: only their times differ from the app's own writes (UTC midnight).
 */
export const timedDocuments = (
  clientId: string,
  { author, draftAuthor }: { author: Author; draftAuthor: Author },
): Entity<ClientDocumentDoc>[] => {
  const document = (
    id: string,
    documentDate: string,
    values: Record<string, unknown>,
    {
      formId = meetingTemplate.id,
      by = author,
      status = 'COMPLETE',
    }: { formId?: string; by?: Author; status?: ClientDocumentDoc['status'] } = {},
  ): Entity<ClientDocumentDoc> => ({
    id,
    formId,
    clientId,
    status,
    documentDate,
    values,
    ...by,
    isArchived: false,
    // Saved a few minutes after the meeting it is dated of, as the old app's default.
    createdOn: new Date(new Date(documentDate).getTime() + 5 * 60_000).toISOString(),
    modifiedOn: new Date(new Date(documentDate).getTime() + 5 * 60_000).toISOString(),
  })
  const html = () => `<p>${faker.lorem.sentence()}</p>`
  const meeting = (place: string, nextFollowUp: string) => ({
    c5: place,
    c6: nextFollowUp,
    c8: '1',
    c9: [],
    c10: false,
    c12: '45',
    c13: '',
    c14: '',
    c15: '',
    c17: html(),
  })
  const note = () => ({ minutes: '30', note: html() })
  const noteForm = { formId: EVOLUTIVE_NOTE_FORM_ID }
  return [
    document(TIMED_AFTERNOON_ID, '2019-06-14T20:45:00.000Z', meeting('1', '2024-06-14T04:00:00.000Z')),
    document(TIMED_NOON_ID, '2019-03-08T17:00:00.000Z', meeting('2', '2024-01-12T05:00:00.000Z')),
    document(TIMED_UTC_EVENING_NOTE_ID, '2019-06-14T23:30:00.000Z', note(), noteForm),
    document(TIMED_LOCAL_NIGHT_NOTE_ID, '2019-06-15T03:30:00.000Z', note(), noteForm),
    document(TIMED_DRAFT_NOTE_ID, '2019-06-14T20:45:00.000Z', note(), {
      ...noteForm,
      by: draftAuthor,
      status: 'DRAFT',
    }),
  ]
}
