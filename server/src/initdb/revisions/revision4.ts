import type { Revision } from '../revision'
import { changeClientForm, findField } from './client-form'

// Old `tools/revisions/revision4.js`: notes in rich text, the client type, client links.

const clientTypeField = {
  labels: { fr: 'Type de client', en: 'Client type' },
  required: true,
  choices: [
    { labels: { fr: 'Participant', en: 'Participant' }, id: '1' },
    { labels: { fr: 'Proche', en: 'Family' }, id: '2' },
    { labels: { fr: 'Intervenant', en: 'Intervenant' }, id: '3' },
  ],
  id: 'clientTypeId',
  controlType: 'combobox',
  order: 2.5,
  isSystem: true,
  parentId: 'c1',
}

export const revision4: Revision = {
  number: 4,
  description: 'ClientForm - modifier Note pour rich text et ajouter type de client et liens entre dossiers clients',
  apply: async (db, log) => {
    await changeClientForm(db, (form) => {
      log('Change the Note field type to Rich Text')
      const notes = findField(form.fields, 'notes')
      if (notes) {
        log('field found, updating')
        notes.controlType = 'rich-text'
      }
      log('Add client type to form')
      if (!findField(form.fields, clientTypeField.id)) form.fields.push(structuredClone(clientTypeField))
    })

    // `ClientFileLink`, as the old script: the links are stored in `ClientLink`, which this index does not cover.
    log('création des index pour ClientFileLink')
    await db.collection('ClientFileLink').createIndex({ clientId1: 1 })
    await db.collection('ClientFileLink').createIndex({ clientId2: 1 })
    log('index créés')

    log('MAJ des dossiers clients existant pour mettre le type Participant par défaut')
    await db.collection('ClientFile').updateMany({}, { $set: { clientTypeId: '1' } })
  },
}
