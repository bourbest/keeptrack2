import fastifyMultipart from '@fastify/multipart'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { assertNotBlocked, currentUser, notBlocked, requirePermission } from '../auth/guards'
import type { SessionUser } from '../auth/session'
import { codecs } from '../db/codecs'
import type { UploadedFileDoc } from '../db/collections'
import { zObjectId } from '../db/convert'
import { badRequest, HttpError, notFound } from '../errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, zBooleanParam } from '../lists'
import { deleteNotificationsOf, notifyFollowers } from '../notifications/notify'
import { idParams } from '../schemas'
import { fileUri, removeUploadedFiles, saveUploadedFile, uploadedFilePath } from './storage'

const listQuerySchema = z.looseObject({ clientId: zObjectId.optional(), isArchived: zBooleanParam })

/** The mock's `documentDate` rule: present and a valid date. */
const zDate = z
  .union([z.string(), z.number()])
  .transform((value) => new Date(value))
  .refine((date) => !Number.isNaN(date.getTime()), 'invalid_date')

// What a client writes: the name and the date; the rest (`uri`, the client file, the author…) is the server's.
const updateSchema = z.looseObject({ name: z.string().min(1), documentDate: zDate })
const createSchema = updateSchema.extend({ clientId: zObjectId })

/**
 * A MIME type as a part declares it (`type/subtype`, parameters dropped); anything else is not recorded, nor
 * `application/octet-stream` (a browser's "unknown"): the content is then served with its extension's type.
 */
const MIME_TYPE = /^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/
const MAX_MIME_TYPE_LENGTH = 127
const UNKNOWN_TYPE = 'application/octet-stream'

const mimeTypeOf = (declared: string | undefined) => {
  const type = declared?.split(';', 1)[0].trim().toLowerCase()
  const valid = type && type !== UNKNOWN_TYPE && type.length <= MAX_MIME_TYPE_LENGTH && MIME_TYPE.test(type)
  return valid ? type : undefined
}

interface UploadedFileRoutesOptions {
  /** Where the contents are written (`UPLOAD_ROOT`). */
  uploadRoot: string
  /** `MAX_UPLOAD_MB`, in bytes: a larger content answers 413. */
  maxUploadBytes: number
}

/**
 * Files of a client file (`clientFiles.readContent`): metadata first (`POST`), then the content (`PUT /:id/content`,
 * multipart, streamed to disk). The content itself is served by `uploadedFileContentRoutes`, under its `uri`. Blocked
 * client files: absent from the list, 403 on their files (a batch refused whole, as the mock).
 */
export const uploadedFileRoutes =
  ({ uploadRoot, maxUploadBytes }: UploadedFileRoutesOptions) =>
  async (scope: FastifyInstance) => {
    const app = scope.withTypeProvider<ZodTypeProvider>()
    const { collections } = app
    const { uploadedFiles } = collections
    app.addHook('preValidation', requirePermission('clientFiles.readContent'))
    // This scope only: the other routes take no multipart body. One file part, no field (the frontend sends neither).
    await app.register(fastifyMultipart, {
      limits: { fileSize: maxUploadBytes, files: 1, fields: 0, parts: 2, fieldSize: 1024, headerPairs: 20 },
    })

    /** The stored file, 404 when missing, 403 when its client file is blocked for the user. */
    const findFile = async (user: SessionUser, id: ObjectId) => {
      const file = await uploadedFiles.findOne({ _id: id })
      if (!file) throw notFound()
      assertNotBlocked(user, file.clientId)
      return file
    }

    app.get('/uploaded-files', { schema: { querystring: listQuerySchema } }, async (request) => {
      const user = currentUser(request)
      const { clientId, isArchived } = request.query
      assertNotBlocked(user, clientId)
      const filter = {
        $and: [{ ...archivedFilter({ isArchived }), ...(clientId && { clientId }) }, notBlocked(user)],
      }
      return findPage(uploadedFiles, filter, pageOptions(request.query), codecs.uploadedFiles.fromDb)
    })

    app.get('/uploaded-files/:id', { schema: { params: idParams } }, async (request) =>
      codecs.uploadedFiles.fromDb(await findFile(currentUser(request), request.params.id)),
    )

    // The mock's checks in its order: the metadata, the client file not blocked, then existing.
    app.post('/uploaded-files', { schema: { body: createSchema } }, async (request) => {
      const user = currentUser(request)
      const { name, clientId, documentDate } = request.body
      assertNotBlocked(user, clientId)
      const client = await collections.clientFiles.findOne({ _id: clientId }, { projection: { _id: 1 } })
      if (!client) throw badRequest('Client does not exist')
      const id = new ObjectId()
      const now = new Date()
      const file: UploadedFileDoc = {
        _id: id,
        name,
        clientId,
        documentDate,
        uri: fileUri(id, name),
        isArchived: false,
        ownerId: user._id,
        authorName: `${user.firstName} ${user.lastName}`,
        authorRole: user.organismRole,
        createdOn: now,
        modifiedOn: now,
      }
      await uploadedFiles.insertOne(file)
      await notifyFollowers(collections, user._id, { type: 'CLIENT_FILE_CREATED', clientId, targetId: id })
      return codecs.uploadedFiles.fromDb(file)
    })

    // The first file part, streamed to disk; its declared MIME type recorded (added), served with the content.
    app.put('/uploaded-files/:id/content', { schema: { params: idParams } }, async (request) => {
      const user = currentUser(request)
      const file = await uploadedFiles.findOne({ _id: request.params.id }, { projection: { clientId: 1, uri: 1 } })
      if (!file) throw badRequest('File does not exist')
      assertNotBlocked(user, file.clientId)
      const filePath = uploadedFilePath(uploadRoot, file.uri)
      if (!filePath) {
        request.log.warn({ fileId: file._id, uri: file.uri }, 'uploaded file outside UPLOAD_ROOT: content refused')
        throw badRequest('Invalid file uri')
      }
      const part = request.isMultipart() ? await request.file({ throwFileSizeLimit: false }) : undefined
      // The mock's `file` part (what the frontend sends); another one is drained, so the request is read to its end.
      if (part?.fieldname !== 'file') {
        part?.file.resume()
        throw badRequest('No file in the request')
      }
      if (!(await saveUploadedFile(filePath, part.file))) {
        throw new HttpError(413, `File too large (${maxUploadBytes} bytes at most)`)
      }
      const mimeType = mimeTypeOf(part.mimetype)
      await uploadedFiles.updateOne({ _id: file._id }, mimeType ? { $set: { mimeType } } : { $unset: { mimeType: '' } })
      return { success: true }
    })

    // Rename or re-date (backend.md [2]: the old `replaceOne` let the body move `uri`, the client file or the author).
    app.put('/uploaded-files/:id', { schema: { params: idParams, body: updateSchema } }, async (request) => {
      const { id } = request.params
      await findFile(currentUser(request), id)
      const { name, documentDate } = request.body
      const file = await uploadedFiles.findOneAndUpdate(
        { _id: id },
        { $set: { name, documentDate, modifiedOn: new Date() } },
        { returnDocument: 'after' },
      )
      if (!file) throw notFound()
      return codecs.uploadedFiles.fromDb(file)
    })

    // Contents, then the files' notifications (backend.md [7]), then the metadata last: run again, an interrupted
    // deletion completes. Unknown ids are ignored; one file of a blocked client file refuses the batch (as the mock).
    app.delete('/uploaded-files', async (request, reply) => {
      const user = currentUser(request)
      const ids = idsFromBody(request.body)
      const files = await uploadedFiles.find({ _id: { $in: ids } }, { projection: { clientId: 1, uri: 1 } }).toArray()
      for (const file of files) assertNotBlocked(user, file.clientId)
      await removeUploadedFiles({ uploadRoot, log: request.log }, files)
      await deleteNotificationsOf(collections, ids)
      await uploadedFiles.deleteMany({ _id: { $in: ids } })
      return reply.status(204).send()
    })
  }
