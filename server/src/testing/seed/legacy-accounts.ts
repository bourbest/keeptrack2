import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { ClientDocumentDoc, UserAccountDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'
import { SEED_PASSWORD, type SeedAccount } from './accounts'
import { meetingTemplate } from './form-templates'

// Accounts and authors as the old app left them in production (doc/plan/step-15.md, 15.6): `email` null or '', an
// `organismRole` null, a stored `fullName` that the names no longer give (an account renamed in the database), a hash
// of the old server (bcryptjs 2: `$2a$08$`), and documents whose `authorName` is the author's former name or whose
// `authorRole` is null. Fixed values, no draw: every name fictitious, written for the seed.

/** Renamed (last name `Côté`, formerly `Pelletier`): stored `fullName` and its documents' `authorName` the former. */
export const LEGACY_RENAMED_ID = '6a1e00000000000000000006'
/** Without organism role, `email` ''. */
export const LEGACY_NO_ROLE_ID = '6a1e00000000000000000007'

export const LEGACY_ACCOUNT_IDS = [LEGACY_RENAMED_ID, LEGACY_NO_ROLE_ID]

/** The renamed account's former name: its stored `fullName` and its documents' `authorName`. */
export const LEGACY_FORMER_NAME = 'Gisèle Pelletier'

/**
 * `SEED_PASSWORD` hashed as the old server did (bcryptjs 2.4, cost 8: `$2a$08$`), with a fixed fictitious salt. Never a
 * production hash.
 */
export const LEGACY_PASSWORD_HASH = '$2a$08$KeepTrackSeedLegacyAcOeB9GKhm5V6x00.rjSCFRgWVedluflCy'

const CREATED_ON = '2019-03-04T14:00:00.000Z'
const MODIFIED_ON = '2019-08-20T13:00:00.000Z'

export const legacyAccounts: SeedAccount[] = [
  {
    id: LEGACY_RENAMED_ID,
    username: 'gpelletier',
    password: SEED_PASSWORD,
    firstName: 'Gisèle',
    lastName: 'Côté',
    organismRole: 'INTER',
    roles: ['canCreateClientFiles', 'canInteractWithClient'],
    isArchived: false,
    email: null,
    createdOn: CREATED_ON,
    modifiedOn: MODIFIED_ON,
  },
  {
    id: LEGACY_NO_ROLE_ID,
    username: 'rfortin',
    password: SEED_PASSWORD,
    firstName: 'Réjean',
    lastName: 'Fortin',
    organismRole: null,
    roles: ['canInteractWithClient'],
    isArchived: false,
    email: '',
    createdOn: CREATED_ON,
    modifiedOn: MODIFIED_ON,
  },
]

/** What the codecs do not write for a legacy account: its old hash, and a stale `fullName`. */
export const legacyAccountStorage: Partial<Record<string, Partial<Pick<UserAccountDoc, 'passwordHash' | 'fullName'>>>> =
  {
    [LEGACY_RENAMED_ID]: { passwordHash: LEGACY_PASSWORD_HASH, fullName: LEGACY_FORMER_NAME },
    [LEGACY_NO_ROLE_ID]: { passwordHash: LEGACY_PASSWORD_HASH },
  }

/** An evolution note by the renamed account, under its former name. */
export const LEGACY_FORMER_NAME_NOTE_ID = '6a1f0000000000000000e001'
/** A "Suivi de rencontre" by the account without organism role: `authorRole` null. */
export const LEGACY_NO_ROLE_MEETING_ID = '6a1f0000000000000000e002'
/** An evolution note by the account without organism role: `authorRole` null. */
export const LEGACY_NO_ROLE_NOTE_ID = '6a1f0000000000000000e003'

export const LEGACY_AUTHOR_DOCUMENT_IDS = [
  LEGACY_FORMER_NAME_NOTE_ID,
  LEGACY_NO_ROLE_MEETING_ID,
  LEGACY_NO_ROLE_NOTE_ID,
]

const DAY_MS = 86_400_000

const isoDay = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00:00.000Z`

/** The documents of the legacy authors on `clientId`, valid by today's rules. */
export const legacyAuthorDocuments = (clientId: string, now: Date): Entity<ClientDocumentDoc>[] => {
  const document = (
    id: string,
    daysAgo: number,
    formId: string,
    values: Record<string, unknown>,
    author: Pick<Entity<ClientDocumentDoc>, 'ownerId' | 'authorName' | 'authorRole'>,
  ): Entity<ClientDocumentDoc> => {
    const createdOn = new Date(now.getTime() - daysAgo * DAY_MS)
    return {
      id,
      formId,
      clientId,
      status: 'COMPLETE',
      documentDate: isoDay(createdOn),
      values,
      ...author,
      isArchived: false,
      createdOn: createdOn.toISOString(),
      modifiedOn: createdOn.toISOString(),
    }
  }
  const formerName = { ownerId: LEGACY_RENAMED_ID, authorName: LEGACY_FORMER_NAME, authorRole: 'INTER' }
  const noRole = { ownerId: LEGACY_NO_ROLE_ID, authorName: 'Réjean Fortin', authorRole: null }
  return [
    document(
      LEGACY_FORMER_NAME_NOTE_ID,
      900,
      EVOLUTIVE_NOTE_FORM_ID,
      { minutes: '30', note: '<p>Premier appel : le participant souhaite rejoindre l’atelier du mardi.</p>' },
      formerName,
    ),
    document(
      LEGACY_NO_ROLE_MEETING_ID,
      890,
      meetingTemplate.id,
      {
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
        c17: '<p>Rencontre au bureau, budget du mois revu ensemble.</p>',
      },
      noRole,
    ),
    document(
      LEGACY_NO_ROLE_NOTE_ID,
      880,
      EVOLUTIVE_NOTE_FORM_ID,
      { minutes: '15', note: '<p>Rappel du rendez-vous de jeudi.</p>' },
      noRole,
    ),
  ]
}
