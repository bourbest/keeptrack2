import type { Revision } from '../revision'
import { first, type FormUpdate, omit, requireField, type Transform, updateFormAndDocuments } from './form-updates'

// Old `tools/revisions/revision6.js`: production templates' checkboxes become radio lists, presence and priority
// reshaped. None of these templates exists outside production: skipped there.

interface PresenceFields {
  pres: string
  abs: string
  na: string
}

const PRESENCE_CHOICES = [
  { labels: { fr: 'Présent(e)', en: 'Present' }, id: '1' },
  { labels: { fr: 'Absente - a avisé', en: 'Missing - Called' }, id: '2' },
  { labels: { fr: "Absente - n'a pas avisé", en: 'Missing - Did not call' }, id: '3' },
]

const convertPresence = (name: string, fields: PresenceFields[]): Transform => {
  const idsToRemove = [...fields.map((field) => field.abs), ...fields.map((field) => field.na)]
  return {
    form: (form, log) => {
      log(name)
      form.fields = form.fields.filter((field) => !idsToRemove.includes(field.id))
      for (const { pres } of fields) {
        const field = requireField(form, pres)
        field.controlType = 'radio-list'
        field.labels = { fr: 'Présence', en: 'Presence' }
        field.required = true
        field.choices = structuredClone(PRESENCE_CHOICES)
      }
    },
    document: (document, log) => {
      log(name)
      log(`converting presence of document ${document._id.toHexString()}`)
      const { values } = document
      for (const { pres, abs } of fields) {
        if (values[pres] === true) values[pres] = '1'
        else if (first(values[abs]) === '1') values[pres] = '2'
        else if (first(values[abs]) === '2') values[pres] = '3'
      }
      document.values = omit(values, idsToRemove)
    },
  }
}

const convertPresence1 = convertPresence('convertPresence1', [
  { pres: 'c5', abs: 'c6', na: 'c7' },
  { pres: 'c10', abs: 'c11', na: 'c12' },
  { pres: 'c16', abs: 'c17', na: 'c18' },
  { pres: 'c21', abs: 'c22', na: 'c23' },
])

const convertPresence2 = convertPresence('convertPresence2', [
  { pres: 'c5', abs: 'c7', na: 'c8' },
  { pres: 'c10', abs: 'c11', na: 'c12' },
  { pres: 'c15', abs: 'c16', na: 'c25' },
  { pres: 'c20', abs: 'c21', na: 'c22' },
])

const convertPresence3 = convertPresence('convertPresence3', [
  { pres: 'c5', abs: 'c7', na: 'c8' },
  { pres: 'c10', abs: 'c11', na: 'c12' },
  { pres: 'c15', abs: 'c16', na: 'c17' },
  { pres: 'c20', abs: 'c21', na: 'c22' },
  { pres: 'c25', abs: 'c26', na: 'c27' },
  { pres: 'c30', abs: 'c31', na: 'c32' },
  { pres: 'c35', abs: 'c36', na: 'c37' },
])

/** The three priority checkboxes become paragraphs, replaced by one radio list (`c31`). */
const PRIORITY_IDS = ['c21', 'c22', 'c23']

const transformPriorityLevel: Transform = {
  form: (form) => {
    for (const id of PRIORITY_IDS) {
      const field = requireField(form, id)
      const labels = field.labels as { fr: string }
      field.controlType = 'paragraph'
      labels.fr = `<b>${labels.fr}</b>`
    }
    form.fields.push({
      labels: { fr: 'Priorité', en: 'New field' },
      required: true,
      choices: [
        { labels: { fr: 'Élevé', en: 'High' }, id: '1' },
        { labels: { fr: 'Moyen', en: 'Average' }, id: '2' },
        { labels: { fr: 'Faible', en: 'Low' }, id: '3' },
      ],
      id: 'c31',
      parentId: 'c18',
      controlType: 'radio-list',
    })
  },
  document: (document, log) => {
    const { values } = document
    log(`old values c21: ${String(values.c21)}  c22: ${String(values.c22)}  c23: ${String(values.c23)}`)
    if (values.c21) values.c31 = '1'
    else if (values.c22) values.c31 = '2'
    else if (values.c23) values.c31 = '3'
    log(`new value: ${String(values.c31)}`)
    document.values = omit(values, PRIORITY_IDS)
  },
}

const ids = (numbers: number[]) => numbers.map((number) => `c${number}`)

const FORMS_TO_UPDATE: FormUpdate[] = [
  { formId: '5c979a26f60a5a0b082bde6d', fields: ['c14'] },
  { formId: '5cc1c090e0410100d09d6a9a', fields: ids([2, 4, 12, 13, 14, 18]) },
  {
    formId: '5cc1d0e9e0410100d09d6aa7',
    fields: ids([
      280, 287, 282, 283, 284, 6, 8, 9, 43, 45, 49, 51, 53, 56, 58, 60, 108, 109, 111, 112, 123, 124, 127, 129, 131,
      133, 135, 140, 142, 144, 146, 148, 153, 154, 164, 166, 168, 173, 175, 177, 179, 181, 183, 188, 190, 195, 198, 203,
      205, 210, 212, 214, 216, 218, 220, 222, 224, 226, 228, 230, 235, 237, 239, 241, 243, 245, 247, 249, 251, 253, 255,
      257, 259, 261, 263, 265, 267, 269, 271, 273,
    ]),
  },
  {
    formId: '5ced79874c12c021cc481dac',
    fields: ids([26, 29, 31, 70, 75, 77, 79, 81, 92, 94, 96, 101, 103, 105, 107, 109, 111, 116]),
  },
  { formId: '5ced9e5b4c12c021cc481dae', transforms: [transformPriorityLevel], fields: ['c5'] },
  { formId: '5ceea01e47f13c1bc4aae5ee', transforms: [convertPresence1] },
  { formId: '5ceea05547f13c1bc4aae5ef', transforms: [convertPresence2] },
  { formId: '5ceea3b147f13c1bc4aae5f0', transforms: [convertPresence3] },
]

export const revision6: Revision = {
  number: 6,
  description: 'Ajustement des formulaires',
  apply: async (db, log) => {
    for (const update of FORMS_TO_UPDATE) await updateFormAndDocuments(db, log, update)
  },
}
