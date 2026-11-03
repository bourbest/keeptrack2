import type { FastifyBaseLogger } from 'fastify'
import type { ObjectId } from 'mongodb'
import type { Collections } from '../db/collections'
import { idForms } from '../db/convert'
import { removeUploadedFile, uploadedFilePath } from '../uploaded-files/storage'

interface CascadeContext {
  collections: Collections
  uploadRoot: string
  log: FastifyBaseLogger
}

/**
 * Deletes client files and everything tied to them (DELETE /client-files, the purge). No transaction (production is a
 * standalone): the steps run in order and each one is idempotent, the client files last, so an interrupted deletion
 * (an error, a crash) leaves them listed and is completed by running it again. Errors are thrown, never swallowed.
 *
 * 1. the uploaded files' contents on disk (an already missing one is skipped), 2. their metadata, 3. the documents
 * (`clientId` stored as an ObjectId or a hex string), 4. the notifications about these client files, and those about
 * their links (the other end's followers), 5. the links (both ends), 6. the blocked files, 7. the subscriptions,
 * 8. the client files.
 */
export const deleteClientFiles = async (
  { collections, uploadRoot, log }: CascadeContext,
  clientIds: readonly ObjectId[],
) => {
  if (clientIds.length === 0) return
  const ids = [...clientIds]
  const files = await collections.uploadedFiles.find({ clientId: { $in: ids } }, { projection: { uri: 1 } }).toArray()
  for (const file of files) {
    const filePath = uploadedFilePath(uploadRoot, file.uri)
    if (filePath) await removeUploadedFile(filePath)
    else log.warn({ fileId: file._id, uri: file.uri }, 'uploaded file outside UPLOAD_ROOT: content left in place')
  }
  await collections.uploadedFiles.deleteMany({ clientId: { $in: ids } })
  await collections.clientDocuments.deleteMany({ clientId: { $in: idForms(ids) } })
  const linkFilter = { $or: [{ clientId1: { $in: ids } }, { clientId2: { $in: ids } }] }
  const links = await collections.clientLinks.find(linkFilter, { projection: { _id: 1 } }).toArray()
  // A notification's `clientId` is the followed client file's: always an ObjectId (subscriptions store one).
  await collections.notifications.deleteMany({
    $or: [{ clientId: { $in: ids } }, { targetId: { $in: links.map(({ _id }) => _id) } }],
  })
  await collections.clientLinks.deleteMany(linkFilter)
  await collections.blockedFiles.deleteMany({ clientId: { $in: ids } })
  await collections.clientFeedSubscriptions.deleteMany({ clientId: { $in: ids } })
  await collections.clientFiles.deleteMany({ _id: { $in: ids } })
  log.info({ clientIds: ids, files: files.length }, 'client files deleted')
}
