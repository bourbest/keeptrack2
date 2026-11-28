import type { ListOptionDoc, UserAccountDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'

/** An account as the API sends it, plus its password in clear: hashed when stored. */
export type SeedAccount = Entity<UserAccountDoc, 'passwordHash' | 'passwordChangedOn' | 'fullName'> & {
  password: string
}

/** Password of every seed account. */
export const SEED_PASSWORD = 'ok'

export const ADMIN_ID = '6a1e00000000000000000001'
export const INTERVENANT_ID = '6a1e00000000000000000002'
export const SAISIE_ID = '6a1e00000000000000000003'
export const DESACTIVE_ID = '6a1e00000000000000000004'
export const COORDO_ID = '6a1e00000000000000000005'

const ALL_ROLES = ['canCreateClientFiles', 'canInteractWithClient', 'formsManager', 'statsProducer', 'usersManager']

const account = (
  id: string,
  username: string,
  firstName: string,
  lastName: string,
  organismRole: string | null,
  roles: string[],
  extra: Partial<SeedAccount> = {},
): SeedAccount => ({
  id,
  username,
  password: SEED_PASSWORD,
  firstName,
  lastName,
  organismRole,
  roles,
  isArchived: false,
  createdOn: '2019-02-17T03:00:00.000Z',
  modifiedOn: '2024-01-10T15:00:00.000Z',
  ...extra,
})

/** The profiles of `doc/conventions/permissions.md`. */
export const seedAccounts: SeedAccount[] = [
  account(ADMIN_ID, 'admin', 'Administrateur', 'admin', 'DIREC', ALL_ROLES),
  account(INTERVENANT_ID, 'intervenant', 'Camille', 'Tremblay', 'INTER', [
    'canCreateClientFiles',
    'canInteractWithClient',
  ]),
  account(SAISIE_ID, 'saisie', 'Alex', 'Gagnon', 'BENEV', []),
  account(DESACTIVE_ID, 'desactive', 'Sam', 'Roy', 'STAG', ['canInteractWithClient'], { isArchived: true }),
  // A role this frontend does not know and a legacy `email`, both kept on save.
  account(
    COORDO_ID,
    'coordo',
    'Dominique',
    'Bouchard',
    'ADJ.ADM',
    ['formsManager', 'statsProducer', 'usersManager', 'legacyRole'],
    {
      email: 'coordo@example.com',
    },
  ),
]

export const seedListOptions: Entity<ListOptionDoc>[] = [
  { id: 201, value: 'INTER', listId: 'OrganismRole', name: 'Intervenante' },
  { id: 202, value: 'BENEV', listId: 'OrganismRole', name: 'Bénévole' },
  { id: 203, value: 'ADJ.ADM', listId: 'OrganismRole', name: 'Adjointe administrative' },
  { id: 204, value: 'DIREC', listId: 'OrganismRole', name: 'Directrice' },
  { id: 205, value: 'STAG', listId: 'OrganismRole', name: 'Stagiaire' },
  { id: 206, value: 'NUTRI', listId: 'OrganismRole', name: 'Nutritionniste' },
  { id: 207, value: 'EEC', listId: 'OrganismRole', name: 'EEC' },
  { id: 208, value: 'OTHER', listId: 'OrganismRole', name: 'Autre' },
  {
    id: 301,
    value: 'canInteractWithClient',
    listId: 'AppRole',
    name: 'Consulter les notes et documents dans les dossiers clients',
  },
  { id: 302, value: 'formsManager', listId: 'AppRole', name: 'Gérer les formulaires' },
  { id: 303, value: 'statsProducer', listId: 'AppRole', name: 'Consulter les rapports' },
  { id: 304, value: 'usersManager', listId: 'AppRole', name: 'Administrer les comptes utilisateurs' },
  { id: 305, value: 'canCreateClientFiles', listId: 'AppRole', name: 'Créer des dossiers clients' },
]
