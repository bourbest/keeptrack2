import { effectiveNodes, type StoredNode } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { type AnyBulkWriteOperation, type Collection, type Document, type Filter, ObjectId } from 'mongodb'
import { isStorableKey } from '../../db/convert'
import type { Revision } from '../revision'

// The new app's normalization of the simple legacy forms (step 15.8), each a form the old app writes and reads too
// (rollback): a title's `headerLevel` stored as a numeric string becomes a number (its editor's default, 1, is one); a
// radio list's `false` becomes `null` (the value of an unanswered radio list); a combobox's one-string array becomes that
// string (what its select writes). The reading tolerance stays (15.1, 15.4): after a rollback the old app may write
// these forms again, and this revision does not run twice. `modifiedOn` is left as is: nobody changed the document.

/** Documents read and written per batch: production may hold far more than the restored dump. */
export const BATCH_SIZE = 500

type StoredForm = Document & { _id: ObjectId; fields?: unknown }

const nodesOf = (form: StoredForm): StoredNode[] => (Array.isArray(form.fields) ? (form.fields as StoredNode[]) : [])

/** The plain form of a legacy value, `undefined` when there is nothing to change. */
export const normalizedValue = (controlType: string, value: unknown): { value: unknown } | undefined => {
  if (controlType === 'radio-list' && value === false) return { value: null }
  if (controlType === 'combobox' && Array.isArray(value) && value.length === 1 && typeof value[0] === 'string')
    return { value: value[0] }
  return undefined
}

/** The nodes in effect whose value may need it: for a repeated id, the last node decides (15.4). */
const choiceNodes = (form: StoredForm) =>
  effectiveNodes(nodesOf(form)).filter(
    ({ id, controlType }) =>
      typeof id === 'string' && isStorableKey(id) && (controlType === 'radio-list' || controlType === 'combobox'),
  )

/** `$set` of each numeric string `headerLevel` as a number, by its index. */
const headerLevels = (form: StoredForm) =>
  Object.fromEntries(
    nodesOf(form).flatMap((node, index) =>
      typeof node.headerLevel === 'string' && /^\d+$/.test(node.headerLevel)
        ? [[`fields.${index}.headerLevel`, Number(node.headerLevel)]]
        : [],
    ),
  )

/**
 * Normalizes the values of `nodes` in the entities `filter` selects, under `prefix` (`values.` for a document, nothing
 * for a client file, whose values are its root fields). Only the values to change are written (`$set`), in batches.
 * Returns the number of entities written.
 */
const normalizeValues = async (
  collection: Collection<Document>,
  filter: Filter<Document>,
  nodes: StoredNode[],
  prefix: string,
) => {
  if (!nodes.length) return 0
  const candidates = nodes.map(({ id, controlType }) => ({
    [`${prefix}${id}`]: controlType === 'radio-list' ? false : { $size: 1 },
  }))
  const projection = Object.fromEntries(nodes.map(({ id }) => [`${prefix}${id}`, 1]))
  const cursor = collection.find({ ...filter, $or: candidates }, { projection, batchSize: BATCH_SIZE })
  let written = 0
  let batch: AnyBulkWriteOperation<Document>[] = []
  const flush = async () => {
    if (!batch.length) return
    await collection.bulkWrite(batch)
    written += batch.length
    batch = []
  }
  for await (const entity of cursor) {
    const values = (prefix ? entity.values : entity) as Record<string, unknown> | undefined
    const set: Record<string, unknown> = {}
    for (const { id, controlType } of nodes) {
      const normalized = normalizedValue(controlType, values?.[id])
      if (normalized) set[`${prefix}${id}`] = normalized.value
    }
    if (Object.keys(set).length) batch.push({ updateOne: { filter: { _id: entity._id }, update: { $set: set } } })
    if (batch.length >= BATCH_SIZE) await flush()
  }
  await flush()
  return written
}

export const revision13: Revision = {
  number: 13,
  description: 'Normalisation des formes héritées (niveaux de titre, radio à false, combobox en tableau)',
  apply: async (db, log) => {
    const forms = db.collection<StoredForm>('FormTemplate')
    const documents = db.collection('ClientDocument')
    let templates = 0
    let written = 0
    // Every template, archived ones and the client form included: documents of an archived template are read too.
    for await (const form of forms.find({}, { projection: { fields: 1 } })) {
      const levels = headerLevels(form)
      if (Object.keys(levels).length) {
        await forms.updateOne({ _id: form._id }, { $set: levels })
        templates++
      }
      written += await normalizeValues(documents, { formId: form._id }, choiceNodes(form), 'values.')
    }
    log(`headerLevel as a number: ${templates} templates`)
    log(`radio list false / combobox array: ${written} documents`)

    const clientForm = await forms.findOne({ _id: new ObjectId(CLIENT_FORM_ID) }, { projection: { fields: 1 } })
    const clientFiles = clientForm
      ? await normalizeValues(db.collection('ClientFile'), {}, choiceNodes(clientForm), '')
      : 0
    log(`radio list false / combobox array: ${clientFiles} client files`)
  },
}
