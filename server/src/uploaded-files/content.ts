import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import type { FastifyInstance } from 'fastify'
import mime from 'mime'
import { assertNotBlocked, currentUser, requirePermission } from '../auth/guards'
import type { Sessions } from '../auth/session'
import { attachment } from '../content-disposition'
import { notFound } from '../errors'
import { UPLOADED_FILES_PREFIX, uploadedFilePath } from './storage'

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code === 'ENOENT'

/** The recorded MIME type (added in 12.8); for an older file, the one of its `uri`'s extension. */
const contentTypeOf = ({ mimeType, uri }: { mimeType?: string; uri: string }) =>
  mimeType ?? mime.getType(path.extname(uri)) ?? 'application/octet-stream'

/**
 * A file's content under its `uri` (`/public/uploaded-files/…`, what the frontend fetches), outside `/api` but with a
 * session (401) and `clientFiles.readContent` (403), its client file not blocked (403); unknown `uri` or missing
 * content → 404. The old server served the folder statically, to anyone (backend.md [2]). Streamed, as a download
 * under the file's name.
 */
export const uploadedFileContentRoutes =
  (sessions: Sessions, { uploadRoot }: { uploadRoot: string }) =>
  (scope: FastifyInstance, _options: unknown, done: () => void) => {
    scope.addHook('onRequest', sessions.requireSession)
    scope.addHook('preValidation', requirePermission('clientFiles.readContent'))

    scope.get<{ Params: { '*': string } }>(`${UPLOADED_FILES_PREFIX}/*`, async (request, reply) => {
      const user = currentUser(request)
      // The path as the browser sends it: decoded (`%20`), dot segments already resolved by the URL.
      const uri = `${UPLOADED_FILES_PREFIX}/${request.params['*']}`
      const file = await scope.collections.uploadedFiles.findOne(
        { uri },
        { projection: { clientId: 1, name: 1, uri: 1, mimeType: 1 } },
      )
      if (!file) throw notFound()
      assertNotBlocked(user, file.clientId)
      const filePath = uploadedFilePath(uploadRoot, file.uri)
      if (!filePath) {
        request.log.warn({ fileId: file._id, uri: file.uri }, 'uploaded file outside UPLOAD_ROOT: not served')
        throw notFound()
      }
      const size = await stat(filePath).then(
        (stats) => (stats.isFile() ? stats.size : null),
        (error: unknown) => {
          if (isMissing(error)) return null
          throw error
        },
      )
      // A file whose upload failed or never came (the old server left them behind).
      if (size === null) throw notFound()
      return (
        reply
          .header('Content-Type', contentTypeOf(file))
          .header('Content-Length', size)
          .header('Content-Disposition', attachment(file.name))
          // Personal data: kept out of shared and browser caches. Opened by itself, the content runs nothing.
          .header('Cache-Control', 'private, no-store')
          .header('Content-Security-Policy', "default-src 'none'; sandbox")
          .send(createReadStream(filePath))
      )
    })

    done()
  }
