import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { ObjectId } from 'mongodb'
import { codecs } from '../db/codecs'
import type { ClientFileDoc, Collections } from '../db/collections'
import { HttpError } from '../errors'

/**
 * The client form's fields (the system template `CLIENT_FORM_ID`): read once per request. Missing (a database initdb
 * did not create) → 500, as the old server.
 */
export const clientForm = async (collections: Collections) => {
  const form = await collections.formTemplates.findOne(
    { _id: new ObjectId(CLIENT_FORM_ID) },
    { projection: { fields: 1 } },
  )
  if (!form) throw new HttpError(500, 'System Client Form Template not found')
  return form
}

/** The French labels of the client form's `clientTypeId` choices, by choice id. */
export const clientTypeLabels = async (collections: Collections): Promise<Map<string, string>> => {
  const { fields } = await clientForm(collections)
  const node = fields.find((field) => field.id === 'clientTypeId')
  const choices = (Array.isArray(node?.choices) ? node.choices : []) as { id?: unknown; labels?: { fr?: unknown } }[]
  return new Map(
    choices.flatMap(({ id, labels }) => (typeof labels?.fr === 'string' ? [[String(id), labels.fr] as const] : [])),
  )
}

/**
 * A client file on the wire with `clientType`, the French label of its type, as the old server added it to its client
 * lists (and the mock to every joined client file). Absent for an unknown type.
 */
export const clientWithType = (client: ClientFileDoc, labels: ReadonlyMap<string, string>) => ({
  ...codecs.clientFiles.fromDb(client),
  clientType: labels.get(String(client.clientTypeId)),
})
