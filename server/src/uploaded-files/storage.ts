import { unlink } from 'node:fs/promises'
import path from 'node:path'

// Uploaded files on disk: their `uri` (`/public/uploaded-files/<a>/<b>/<id>.<ext>`) resolved under `UPLOAD_ROOT`,
// which stands for the old `<appPath>/public` (the whole of it: the old front's assets too).

const PUBLIC_PREFIX = '/public/'
const FILES_FOLDER = 'uploaded-files'

/**
 * Where a file's content lives, or null for a `uri` outside `UPLOAD_ROOT/uploaded-files`: the old server built the
 * extension from the name the user typed (`x./../../index.html`), a stored `uri` may point anywhere in `public`.
 */
export const uploadedFilePath = (uploadRoot: string, uri: unknown): string | null => {
  if (typeof uri !== 'string' || !uri.startsWith(`${PUBLIC_PREFIX}${FILES_FOLDER}/`)) return null
  const folder = path.resolve(uploadRoot, FILES_FOLDER)
  const target = path.resolve(path.resolve(uploadRoot), uri.slice(PUBLIC_PREFIX.length))
  const relative = path.relative(folder, target)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null
  return target
}

const isMissing = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code === 'ENOENT'

/** Removes a file's content; an already missing one (a failed upload, a deletion run again) is not an error. */
export const removeUploadedFile = async (filePath: string) => {
  try {
    await unlink(filePath)
  } catch (error) {
    if (!isMissing(error)) throw error
  }
}
