import type { Revision } from '../revision'

// Old `tools/revisions/revision9.js`.

export const revision9: Revision = {
  number: 9,
  description: 'Ajout de la table pour bloquer dossier client',
  apply: async (db, log) => {
    log('création des index pour BlockedFile')
    await db.collection('BlockedFile').createIndex({ userId: 1 })
    log('index créés')
  },
}
