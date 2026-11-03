import type { Revision } from '../revision'
import { upsertListOptions } from './createdb'

// Old `tools/revisions/revision8.js`.

export const revision8: Revision = {
  number: 8,
  description: 'Ajout de nouveaux rôles',
  apply: async (db, log) => {
    log('adding new roles')
    await upsertListOptions(db, [
      { _id: 205, value: 'STAG', listId: 'OrganismRole', name: 'Stagiaire' },
      { _id: 206, value: 'NUTRI', listId: 'OrganismRole', name: 'Nutritionniste' },
      { _id: 207, value: 'EEC', listId: 'OrganismRole', name: 'EEC' },
    ])
    log('new roles added')
  },
}
