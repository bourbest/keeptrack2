import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { type Db, type Document, ObjectId } from 'mongodb'

/** A template node as stored: anything may be there. */
export type StoredField = Document & { id: string }

type ClientForm = Document & { _id: ObjectId; fields: StoredField[] }

/** Reads the client form, lets `change` edit it, writes it back whole (`replaceOne`, as the old revisions). */
export const changeClientForm = async (db: Db, change: (form: ClientForm) => void) => {
  const forms = db.collection<ClientForm>('FormTemplate')
  const _id = new ObjectId(CLIENT_FORM_ID)
  const form = await forms.findOne({ _id })
  // Created by revision 1: missing only on a damaged database (the old script crashed there too).
  if (!form) throw new Error(`Client form ${CLIENT_FORM_ID} not found`)
  change(form)
  await forms.replaceOne({ _id }, form)
}

export const findField = (fields: StoredField[], id: string) => fields.find((field) => field.id === id)
