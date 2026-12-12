import type { Revision } from '../revision'
import { changeClientForm, findField } from './client-form'

// The first revision of the new app: the business glossary says « participant », not « client ».

export const revision12: Revision = {
  number: 12,
  description: 'ClientForm - libellé « Type de participant »',
  apply: async (db, log) => {
    await changeClientForm(db, (form) => {
      const clientType = findField(form.fields, 'clientTypeId')
      if (!clientType) return
      log('Rename the client type to participant type')
      clientType.labels = { fr: 'Type de participant', en: 'Participant type' }
    })
  },
}
