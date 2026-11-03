import type { Revision } from '../revision'
import { changeClientForm, findField } from './client-form'

// Old `tools/revisions/revision10.js` (its description, copied from revision 9, is kept as is).

const pronounField = {
  labels: { fr: 'Pronom', en: 'Pronoun' },
  required: true,
  choices: [
    { labels: { fr: 'Il', en: 'He' }, id: '1' },
    { labels: { fr: 'Elle', en: 'She' }, id: '2' },
    { labels: { fr: 'Iel', en: 'They' }, id: '3' },
  ],
  id: 'pronoun',
  controlType: 'radio-list',
  order: 2.5,
  isSystem: true,
  parentId: 'c1',
}

export const revision10: Revision = {
  number: 10,
  description: 'Ajout de la table pour bloquer dossier client',
  apply: async (db, log) => {
    log('Adding pronoun field to client form')
    await changeClientForm(db, (form) => {
      if (!findField(form.fields, pronounField.id)) form.fields.push(structuredClone(pronounField))
    })
  },
}
