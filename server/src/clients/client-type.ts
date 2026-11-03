import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { ObjectId } from 'mongodb'
import { codecs } from '../db/codecs'
import type { ClientFileDoc, Collections } from '../db/collections'

/** The French labels of the client form's `clientTypeId` choices, by choice id (empty without the client form). */
export const clientTypeLabels = async (collections: Collections): Promise<Map<string, string>> => {
  const clientForm = await collections.formTemplates.findOne(
    { _id: new ObjectId(CLIENT_FORM_ID) },
    { projection: { fields: 1 } },
  )
  const node = clientForm?.fields.find((field) => field.id === 'clientTypeId')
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
