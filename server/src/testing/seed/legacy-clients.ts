import type { ClientFileDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'

// Client files as the old app left them in production (doc/plan/step-15.md, 15.3): keys the client template gained
// later are missing (`pronoun`, `notes`, `acceptPublipostageModifiedOn`), free values its form never checked (phones,
// email, postal code, civic number, `-` for an unknown address part), compound names. Shapes only, every value
// invented. Not valid by today's rules on purpose: `pronoun` is required.

const DAY_MS = 86_400_000

/**
 * Marie-Ève Gagnon-Roy: no phone (`''`, message `''`), no email, `-` for every required address part, `originId` at
 * `null`, `birthDate` at Montreal's winter midnight (05 h UTC), no `notes`.
 */
export const LEGACY_DASHES_ID = '6a1f0000000000000000c001'
/**
 * Jean-François D'Amours: main phone in a free format without message, alternate phone after a text prefix, an email
 * with a space, a lowercase postal code, a civic number with a letter, notes in plain text with a `<span class>` and
 * a `<br>`.
 */
export const LEGACY_FREE_TEXT_ID = '6a1f0000000000000000c002'
/**
 * Élise L'Heureux: main phone without `messageOption`, an email without a domain dot, a postal code of letters, a
 * civic number range (`10-12`), notes `''`.
 */
export const LEGACY_PARTIAL_PHONE_ID = '6a1f0000000000000000c003'

export const LEGACY_CLIENT_IDS = [LEGACY_DASHES_ID, LEGACY_FREE_TEXT_ID, LEGACY_PARTIAL_PHONE_ID]

/** Errors `validateValues` gives each legacy client file (as the old server): the missing pronoun only. */
export const LEGACY_CLIENT_SERVER_ERRORS: Record<string, Record<string, string>> = Object.fromEntries(
  LEGACY_CLIENT_IDS.map((id) => [id, { pronoun: 'required' }]),
)

type SeedClient = Entity<ClientFileDoc, 'fullName'>

/**
 * The legacy client files, active, as the API would send them. Drawn after the rest of the seed (no faker): its names
 * and contents stay. Created 400 days before `now`: recent enough to stay out of the purge.
 */
export const legacyClients = (now: Date): SeedClient[] => {
  const createdOn = new Date(now.getTime() - 400 * DAY_MS).toISOString()
  const modifiedOn = new Date(now.getTime() - 300 * DAY_MS).toISOString()
  const meta = { isArchived: false, createdOn, modifiedOn }
  return [
    {
      id: LEGACY_DASHES_ID,
      ...meta,
      firstName: 'Marie-Ève',
      lastName: 'Gagnon-Roy',
      gender: 'F',
      clientTypeId: '1',
      birthDate: '1984-03-10T05:00:00.000Z',
      originId: null,
      email: '',
      acceptPublipostage: false,
      mainPhoneNumber: { value: '', messageOption: '' },
      alternatePhoneNumber: { value: '', messageOption: '' },
      address: { civicNumber: '-', streetName: '-', app: '', city: '-', postalCode: '-' },
    },
    {
      id: LEGACY_FREE_TEXT_ID,
      ...meta,
      firstName: 'Jean-François',
      lastName: "D'Amours",
      gender: 'M',
      clientTypeId: '2',
      birthDate: null,
      originId: '1',
      notes: 'Rappeler le <span class="ql-size-small">lundi</span><br>Préfère le matin',
      email: 'jf damours@exemple.ca',
      acceptPublipostage: true,
      mainPhoneNumber: { value: '418 555-0142 cell', messageOption: '' },
      alternatePhoneNumber: { value: 'Travail : 418-555-0199', messageOption: '2' },
      address: { civicNumber: '12A', streetName: 'rue des Érables', app: '', city: 'Québec', postalCode: 'g1r 4p5' },
    },
    {
      id: LEGACY_PARTIAL_PHONE_ID,
      ...meta,
      firstName: 'Élise',
      lastName: "L'Heureux",
      gender: 'F',
      clientTypeId: '1',
      birthDate: null,
      originId: '',
      notes: '',
      email: 'elise.lheureux@exemple',
      acceptPublipostage: false,
      mainPhoneNumber: { value: '1-418-555-0163' },
      alternatePhoneNumber: { value: '', messageOption: '' },
      address: { civicNumber: '10-12', streetName: 'avenue Royale', app: '3', city: 'Beauport', postalCode: 'inco' },
    },
  ]
}
