import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import type { Revision } from '../revision'
import { first, type FormUpdate, omit, requireField, type Transform, updateFormAndDocuments } from './form-updates'

// Old `tools/revisions/revision7.js`: the client form's gender becomes editable; a production template's presence
// fixed (skipped where it does not exist).

const allowEditGender: Transform = {
  form: (form) => {
    const gender = requireField(form, 'gender')
    gender.lockChoiceValues = false
    gender.lockRequired = false
  },
}

const correctPresence: Transform = {
  form: (form) => {
    form.fields = form.fields.filter((field) => field.id !== 'c6' && field.id !== 'c8')
    form.fields.push({ columnCount: '2', id: 'c8', controlType: 'grid', order: 2, parentId: 'c0' })
  },
  document: (document) => {
    const { values } = document
    if (first(values.c6) === '1') values.c10 = '2'
    else if (first(values.c6) === '2') values.c10 = '3'
    document.values = omit(values, ['c6'])
  },
}

const FORMS_TO_UPDATE: FormUpdate[] = [
  { formId: '5ceea3b147f13c1bc4aae5f0', transforms: [correctPresence] },
  { formId: CLIENT_FORM_ID, transforms: [allowEditGender] },
]

export const revision7: Revision = {
  number: 7,
  description: 'Correction des formulaires',
  apply: async (db, log) => {
    for (const update of FORMS_TO_UPDATE) await updateFormAndDocuments(db, log, update)
  },
}
