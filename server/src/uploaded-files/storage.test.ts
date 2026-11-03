import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { removeUploadedFile, uploadedFilePath } from './storage'

const root = mkdtempSync(path.join(tmpdir(), 'kt-storage-'))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('uploadedFilePath', () => {
  it('resolves a uri under UPLOAD_ROOT, in place of /public', () => {
    expect(uploadedFilePath(root, '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f58.pdf')).toBe(
      path.join(root, 'uploaded-files', '5c', '68', '5c68cc728942ac414cc80f58.pdf'),
    )
  })

  it.each(['/public/../secret.txt', '/public/uploaded-files/../../x', '/etc/passwd', '/public/', 'public/a', '', null])(
    'refuses %s',
    (uri) => {
      expect(uploadedFilePath(root, uri)).toBeNull()
    },
  )
})

describe('removeUploadedFile', () => {
  it('removes the file; an already missing one is not an error', async () => {
    const filePath = path.join(root, 'a.txt')
    writeFileSync(filePath, 'fictif')
    await removeUploadedFile(filePath)
    expect(existsSync(filePath)).toBe(false)
    await expect(removeUploadedFile(filePath)).resolves.toBeUndefined()
  })

  it('throws anything else', async () => {
    // A directory cannot be unlinked (EPERM / EISDIR).
    await expect(removeUploadedFile(root)).rejects.toThrow()
  })
})
