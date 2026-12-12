import { fakerFR_CA as faker } from '@faker-js/faker'
import type { ClientDocumentDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { meetingTemplate } from './form-templates'

// Documents as the old app left them in production (doc/plan/step-15.md, 15.1), on "Suivi de rencontre" and an
// evolution note: values the current rules refuse or do not model. Shapes only, every text fictitious. Not valid by
// today's rules on purpose.

const DAY_MS = 86_400_000

/** A required radio list (`c8`) stored as `false`, a combobox (`c5`) as a one-element array, unknown keys. */
export const LEGACY_FALSE_RADIO_ID = '6a1f0000000000000000a001'
/** Fields of the template missing from the values (two required ones), an empty rich text (`''`). */
export const LEGACY_MISSING_FIELDS_ID = '6a1f0000000000000000a002'
/** Legacy shapes that the form reads as valid: it saves again as is. */
export const LEGACY_RESAVABLE_ID = '6a1f0000000000000000a003'
/** A required radio list at `null`, a rich text of empty paragraphs only. */
export const LEGACY_EMPTY_PARAGRAPHS_ID = '6a1f0000000000000000a004'
/** A completed evolution note by another author (read-only for admin): its duration missing, its text `''`. */
export const LEGACY_EMPTY_NOTE_ID = '6a1f0000000000000000a005'

/**
 * Errors `validateValues` gives each legacy document (as the old server): the form reads `false` and the arrays, and
 * refuses the missing required fields only (with the empty rich texts, which the server accepts).
 */
export const LEGACY_SERVER_ERRORS: Record<string, Record<string, string>> = {
  [LEGACY_FALSE_RADIO_ID]: { c5: 'isOfTypeString', c8: 'isOfTypeString' },
  [LEGACY_MISSING_FIELDS_ID]: { c8: 'required', c12: 'required', c17: 'required' },
  [LEGACY_RESAVABLE_ID]: { c5: 'isOfTypeString' },
  [LEGACY_EMPTY_PARAGRAPHS_ID]: { c8: 'required' },
  [LEGACY_EMPTY_NOTE_ID]: { minutes: 'required', note: 'required' },
}

export const LEGACY_DOCUMENT_IDS = Object.keys(LEGACY_SERVER_ERRORS)

const isoDay = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00:00.000Z`

type Author = Pick<Entity<ClientDocumentDoc>, 'ownerId' | 'authorName' | 'authorRole'>

/**
 * The legacy documents of `clientId`, by `author` (the note by `noteAuthor`). Drawn after the rest of the seed: its
 * names and contents stay. An unknown key holding a date is a `Date` (the old server stored it so), not the wire's ISO
 * string.
 */
export const legacyDocuments = (
  clientId: string,
  { author, noteAuthor }: { author: Author; noteAuthor: Author },
  now: Date,
): Entity<ClientDocumentDoc>[] => {
  const document = (
    id: string,
    daysAgo: number,
    values: Record<string, unknown>,
    { formId = meetingTemplate.id, by = author } = {},
  ): Entity<ClientDocumentDoc> => {
    const createdOn = new Date(now.getTime() - daysAgo * DAY_MS)
    return {
      id,
      formId,
      clientId,
      status: 'COMPLETE',
      documentDate: isoDay(createdOn),
      values,
      ...by,
      isArchived: false,
      createdOn: createdOn.toISOString(),
      modifiedOn: createdOn.toISOString(),
    }
  }
  const html = () => `<p>${faker.lorem.sentence()}</p>`
  // Titles and paragraphs: the old app stored '' for them.
  const layout = { c2: '', c3: '' }
  return [
    document(LEGACY_FALSE_RADIO_ID, 1000, {
      ...layout,
      c5: ['2'],
      c6: null,
      c8: false,
      c9: [],
      c10: true,
      c12: '30',
      c13: '',
      c14: '',
      c15: '',
      c17: html(),
      // Keys of fields since removed from the template.
      c21: true,
      c22: new Date(isoDay(new Date(now.getTime() - 1100 * DAY_MS))),
      c23: faker.lorem.words(2),
      c24: ['1', '2'],
      c25: null,
    }),
    document(LEGACY_MISSING_FIELDS_ID, 990, { ...layout, c5: '1', c17: '' }),
    document(LEGACY_RESAVABLE_ID, 980, {
      ...layout,
      c5: ['1'],
      c8: '3',
      c12: '20',
      c13: '',
      c17: html(),
      c21: false,
      c22: new Date(isoDay(new Date(now.getTime() - 1090 * DAY_MS))),
    }),
    document(LEGACY_EMPTY_PARAGRAPHS_ID, 970, {
      ...layout,
      c5: '2',
      c8: null,
      c12: '15',
      c17: '<p><br></p><p></p>',
    }),
    document(LEGACY_EMPTY_NOTE_ID, 960, { note: '' }, { formId: EVOLUTIVE_NOTE_FORM_ID, by: noteAuthor }),
  ]
}
