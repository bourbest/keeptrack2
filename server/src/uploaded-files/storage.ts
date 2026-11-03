import { unlink } from 'node:fs/promises'
import path from 'node:path'

// Uploaded files on disk: their `uri` (`/public/uploaded-files/<a>/<b>/<id>.<ext>`) resolved under `UPLOAD_ROOT`,
// which stands for the old `<appPath>/public`.

const PUBLIC_PREFIX = '/public/'

/** Where a file's content lives, or null for a `uri` that does not resolve inside `UPLOAD_ROOT`. */
export const uploadedFilePath = (uploadRoot: string, uri: unknown): string | null => {
  if (typeof uri !== 'string' || !uri.startsWith(PUBLIC_PREFIX)) return null
  const root = path.resolve(uploadRoot)
  const target = path.resolve(root, uri.slice(PUBLIC_PREFIX.length))
  const relative = path.relative(root, target)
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
