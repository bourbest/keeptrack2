import type { Revision } from '../revision'
import { upsertListOptions } from './createdb'

// Old `tools/revisions/revision11.js`.

export const revision11: Revision = {
  number: 11,
  description: 'Ajout de nouveaux rôles',
  apply: async (db, log) => {
    log('adding new roles')
    await upsertListOptions(db, [{ _id: 208, value: 'OTHER', listId: 'OrganismRole', name: 'Autre' }])
    log('new roles added')
  },
}
