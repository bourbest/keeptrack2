import type { Revision } from '../revision'
import { changeClientForm, findField } from './client-form'

// Old `tools/revisions/revision2.js`: template properties the client form lacked at the time (already in the data of
// revision 1: rewritten with the same values), the address field's labels.

export const revision2: Revision = {
  number: 2,
  description: 'Ajout des propriétés manquantes au formulaire Participant',
  apply: async (db, log) => {
    log('Adding missing properties to ClientForm')
    await changeClientForm(db, (form) => {
      form.clientLink = 'NO_LINK'
      form.documentDate = 'USE_CREATION_DATE'
      form.documentDateLabels = { fr: 'Date de création', en: 'Creation date' }
      form.documentStatus = 'NO_DRAFT'
      const address = findField(form.fields, 'address')
      if (address) {
        log('field found, updating')
        address.labels = { fr: 'adresse', en: 'address' }
      }
    })
  },
}
