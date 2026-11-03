import { ROLES } from '@keeptrack/shared/roles'
import { collectionsOf } from '../../db/collections'
import type { Revision } from '../revision'

// Old `tools/revisions/revision5.js`: creating a client file becomes a role of its own (`canCreateClientFiles`),
// given to whoever could already work on client files.

export const revision5: Revision = {
  number: 5,
  description: 'Permission - permettre de créer des dossiers sans en voir les détails',
  apply: async (db, log) => {
    const { listOptions, userAccounts } = collectionsOf(db)

    log('correction du libellé pour la modification de dossiers clients')
    await listOptions.replaceOne(
      { _id: 301 },
      {
        value: ROLES.readContent,
        listId: 'AppRole',
        name: 'Consulter les notes et documents dans les dossiers clients',
      },
    )

    log(
      'MAJ des utilisateurs qui avaient accès aux dossiers clients pour leur ajouter la permission canCreateClientFiles',
    )
    for (const account of await userAccounts.find({}).toArray()) {
      if (account.roles.includes(ROLES.readContent) && !account.roles.includes(ROLES.access)) {
        await userAccounts.updateOne({ _id: account._id }, { $set: { roles: [...account.roles, ROLES.access] } })
      }
    }

    log('ajout de la permission dans la liste')
    await listOptions.insertOne({
      _id: 305,
      value: ROLES.access,
      listId: 'AppRole',
      name: 'Créer des dossiers clients',
    })
  },
}
