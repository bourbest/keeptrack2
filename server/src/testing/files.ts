import { ObjectId } from 'mongodb'
import type { UploadedFileDoc } from '../db/collections'
import { fileUri } from '../uploaded-files/storage'
import { T0 } from './clients'

// Fictitious uploaded files for the route tests.

/** A stored file's metadata, as the old server wrote it (`uri` from its id and name). */
export const testFile = (
  clientId: ObjectId,
  ownerId: ObjectId,
  name: string,
  fields: Partial<UploadedFileDoc> = {},
): UploadedFileDoc => {
  const _id = fields._id ?? new ObjectId()
  return {
    _id,
    clientId,
    name,
    uri: fileUri(_id, name),
    documentDate: new Date('2024-04-30T00:00:00.000Z'),
    isArchived: false,
    ownerId,
    authorName: 'Prénom intervenant',
    authorRole: 'INTER',
    createdOn: T0,
    modifiedOn: T0,
    ...fields,
  }
}

const BOUNDARY = '----keeptrack-test-boundary'

/** A multipart body of one `file` part, as the frontend's upload (`http.upload`): `inject`'s payload and headers. */
export const multipart = (content: Buffer | string, filename: string, type?: string) => ({
  headers: { 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
  payload: Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
        (type ? `Content-Type: ${type}\r\n` : '') +
        '\r\n',
    ),
    Buffer.from(content),
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ]),
})
