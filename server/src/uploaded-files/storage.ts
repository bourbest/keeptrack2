import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm, unlink } from 'node:fs/promises'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout } from 'node:timers/promises'
import type { FastifyBaseLogger } from 'fastify'
import type { ObjectId } from 'mongodb'

// Uploaded files on disk: their `uri` (`/public/uploaded-files/<a>/<b>/<id>.<ext>`) resolved under `UPLOAD_ROOT`,
// which stands for the old `<appPath>/public` (the whole of it: the old front's assets too).

const PUBLIC_PREFIX = '/public/'
const FILES_FOLDER = 'uploaded-files'

/** The URL of the files' contents (an authenticated route, never the SPA nor the static files): their `uri`s. */
export const UPLOADED_FILES_PREFIX = `${PUBLIC_PREFIX}${FILES_FOLDER}`

const MAX_EXTENSION_LENGTH = 16

/**
 * A new file's `uri`, as the old `setFileUri`: `/public/uploaded-files/<last 3>/<3 before>/<id>.<ext>`, the extension
 * from the name's last dot. Unlike the old one, the extension keeps only letters and digits, at most 16 of them (the
 * old one took the typed name's: `x./../../index.html` left the folder); none when nothing is left.
 */
export const fileUri = (id: ObjectId, name: string) => {
  const hex = id.toHexString()
  const dot = name.lastIndexOf('.')
  const extension =
    dot === -1
      ? ''
      : name
          .slice(dot + 1)
          .replaceAll(/[^A-Za-z0-9]/g, '')
          .slice(0, MAX_EXTENSION_LENGTH)
  return `${UPLOADED_FILES_PREFIX}/${hex.slice(-3)}/${hex.slice(-6, -3)}/${hex}${extension && `.${extension}`}`
}

/**
 * Where a file's content lives, or null for a `uri` outside `UPLOAD_ROOT/uploaded-files`: the old server built the
 * extension from the name the user typed (`x./../../index.html`), a stored `uri` may point anywhere in `public`.
 */
export const uploadedFilePath = (uploadRoot: string, uri: unknown): string | null => {
  if (typeof uri !== 'string' || !uri.startsWith(`${UPLOADED_FILES_PREFIX}/`)) return null
  const folder = path.resolve(uploadRoot, FILES_FOLDER)
  const target = path.resolve(path.resolve(uploadRoot), uri.slice(PUBLIC_PREFIX.length))
  const relative = path.relative(folder, target)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null
  return target
}

export const isMissing = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code === 'ENOENT'

/** Removes a file's content; an already missing one (a failed upload, a deletion run again) is not an error. */
export const removeUploadedFile = async (filePath: string) => {
  try {
    await unlink(filePath)
  } catch (error) {
    if (!isMissing(error)) throw error
  }
}

interface StoredContent {
  _id: ObjectId
  uri: string
}

/**
 * Removes the contents of `files` (before their metadata: run again, a deletion completes). A `uri` outside
 * `UPLOAD_ROOT/uploaded-files` is left in place, with a warning.
 */
export const removeUploadedFiles = async (
  { uploadRoot, log }: { uploadRoot: string; log: FastifyBaseLogger },
  files: readonly StoredContent[],
) => {
  for (const file of files) {
    const filePath = uploadedFilePath(uploadRoot, file.uri)
    if (filePath) await removeUploadedFile(filePath)
    else log.warn({ fileId: file._id, uri: file.uri }, 'uploaded file outside UPLOAD_ROOT: content left in place')
  }
}

/** Windows: renaming over a file another process holds open (antivirus, indexer, a download in progress). */
const TRANSIENT_RENAME_ERRORS = new Set(['EPERM', 'EACCES', 'EBUSY'])
const RENAME_DELAYS_MS = [20, 50, 100, 200, 400, 800]

/**
 * `rename(from, to)`, `to` replaced; retried after a growing delay (1.6 s in all) while the target is held open, then
 * the last error is thrown. `rename` and `delaysMs`: for the tests.
 */
export const replaceFile = async (
  from: string,
  to: string,
  {
    rename: renameFile = rename,
    delaysMs = RENAME_DELAYS_MS,
  }: { rename?: (from: string, to: string) => Promise<void>; delaysMs?: readonly number[] } = {},
) => {
  for (let attempt = 0; ; attempt++) {
    try {
      await renameFile(from, to)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException | null)?.code
      if (attempt >= delaysMs.length || !code || !TRANSIENT_RENAME_ERRORS.has(code)) throw error
      await setTimeout(delaysMs[attempt])
    }
  }
}

/** A multipart file part (busboy): `truncated` once it went past the size limit, the rest discarded. */
type FilePart = Readable & { truncated: boolean }

/**
 * Streams `content` to `filePath` (folders created): written to a temporary file next to it, renamed once complete, so
 * a failed or refused upload never leaves a partial content in place of the previous one. `false` when the part went
 * past the size limit (nothing kept).
 */
export const saveUploadedFile = async (filePath: string, content: FilePart): Promise<boolean> => {
  await mkdir(path.dirname(filePath), { recursive: true })
  const partial = `${filePath}.${randomUUID()}.part`
  try {
    await pipeline(content, createWriteStream(partial, { flags: 'wx' }))
    if (content.truncated) {
      await rm(partial, { force: true })
      return false
    }
    await replaceFile(partial, filePath)
    return true
  } catch (error) {
    await rm(partial, { force: true })
    throw error
  }
}
