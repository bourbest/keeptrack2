// Unit test fixtures, fictitious: accounts of the dev and E2E seed (server/src/testing/seed/accounts.ts), as the API
// sends them.

const account = (id: string, username: string, organismRole: string, roles: string[], extra = {}) => ({
  id,
  username,
  firstName: 'Prénom',
  lastName: username,
  organismRole,
  roles,
  isArchived: false,
  createdOn: '2019-02-17T03:00:00.000Z',
  modifiedOn: '2024-01-10T15:00:00.000Z',
  ...extra,
})

export const accountFixtures = [
  account('6a1e00000000000000000002', 'intervenant', 'INTER', ['canCreateClientFiles', 'canInteractWithClient']),
  // A role this frontend does not know and a legacy `email`, both kept on save.
  account(
    '6a1e00000000000000000005',
    'coordo',
    'ADJ.ADM',
    ['formsManager', 'statsProducer', 'usersManager', 'legacyRole'],
    {
      email: 'coordo@example.com',
    },
  ),
]
