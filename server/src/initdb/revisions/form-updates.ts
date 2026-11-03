import { type Db, type Document, ObjectId } from 'mongodb'
import type { Log } from '../revision'
import { findField, type StoredField } from './client-form'

// Revisions 6 and 7 (old `updateFormAndDocuments`): reshape production templates by id, then each of their
// documents. Mostly production's own forms: absent from any other database.

export type StoredForm = Document & { _id: ObjectId; name: string; fields: StoredField[] }
export type StoredDocument = Document & { _id: ObjectId; values: Record<string, unknown> }

/** Old `transform(form)` and `transform(null, document)`. */
export interface Transform {
  form?: (form: StoredForm, log: Log) => void
  document?: (document: StoredDocument, log: Log) => void
}

export interface FormUpdate {
  formId: string
  /** Checkboxes become radio lists: the stored value, an array, becomes its first item. */
  fields?: string[]
  transforms?: Transform[]
}

/** The old code dereferenced the field: a missing one aborted the run. */
export const requireField = (form: StoredForm, id: string) => {
  const field = findField(form.fields, id)
  if (!field) throw new Error(`Field ${id} not found in form ${form.name}`)
  return field
}

/** `value[0]`: the first checked box (throws on a missing value, as the old code). */
export const first = (value: unknown) => (value as ArrayLike<unknown>)[0]

export const omit = (values: Record<string, unknown>, ids: string[]) =>
  Object.fromEntries(Object.entries(values).filter(([id]) => !ids.includes(id)))

export const updateFormAndDocuments = async (db: Db, log: Log, update: FormUpdate) => {
  const forms = db.collection('FormTemplate')
  const documents = db.collection('ClientDocument')
  const formId = new ObjectId(update.formId)
  const form = (await forms.findOne({ _id: formId })) as StoredForm | null
  // Correction: the old script crashed on a database without this form.
  if (!form) {
    log(`form ${update.formId} not found, skipped`)
    return
  }
  log(`updating form ${form.name}`)
  for (const id of update.fields ?? []) {
    log(`updating field ${id}`)
    const field = findField(form.fields, id)
    if (field) field.controlType = 'radio-list'
    else log('field not found')
  }
  for (const transform of update.transforms ?? []) transform.form?.(form, log)
  await forms.replaceOne({ _id: formId }, form)

  log('finding documents related to form')
  const related = (await documents.find({ formId }).toArray()) as StoredDocument[]
  log(`${related.length} documents found`)
  for (const document of related) {
    log(`updating document id ${document._id.toHexString()}`)
    for (const id of update.fields ?? []) {
      if (document.values[id]) document.values[id] = first(document.values[id])
    }
    for (const transform of update.transforms ?? []) transform.document?.(document, log)
    await documents.replaceOne({ _id: document._id }, document)
  }
}
