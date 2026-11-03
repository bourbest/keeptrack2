import type { Revision } from '../revision'

// Old `tools/revisions/revision3.js`.

export const revision3: Revision = {
  number: 3,
  description: 'Ajout des index pour upload de fichiers',
  apply: async (db, log) => {
    log('creating uploadFile index')
    await db.collection('UploadedFile').createIndex({ clientId: 1 })
  },
}
