import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { afterAll, describe, expect, it } from 'vitest'
import { removeUploadedFile, saveUploadedFile, uploadedFilePath } from './storage'

const root = mkdtempSync(path.join(tmpdir(), 'kt-storage-'))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('uploadedFilePath', () => {
  it('resolves a uri under UPLOAD_ROOT, in place of /public', () => {
    expect(uploadedFilePath(root, '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f58.pdf')).toBe(
      path.join(root, 'uploaded-files', '5c', '68', '5c68cc728942ac414cc80f58.pdf'),
    )
    // Dots that stay inside uploaded-files are harmless.
    expect(uploadedFilePath(root, '/public/uploaded-files/5c/68/x./../y.pdf')).toBe(
      path.join(root, 'uploaded-files', '5c', '68', 'y.pdf'),
    )
  })

  it.each([
    '/public/../secret.txt',
    '/public/uploaded-files/../../x',
    // Legacy: the extension came from the typed name; still under UPLOAD_ROOT, but out of uploaded-files.
    '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f58.x./../../../../index.html',
    '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f58.x./../../../../../outside.txt',
    '/public/uploaded-files/..',
    '/public/uploaded-files/',
    '/public/index.html',
    '/public/uploaded-files-other/a.pdf',
    '/etc/passwd',
    '/public/',
    'public/a',
    '',
    null,
  ])('refuses %s', (uri) => {
    expect(uploadedFilePath(root, uri)).toBeNull()
  })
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

describe('saveUploadedFile', () => {
  const part = (chunks: (string | Error)[], truncated = false) =>
    Object.assign(
      Readable.from(
        (function* () {
          for (const chunk of chunks) {
            if (chunk instanceof Error) throw chunk
            yield Buffer.from(chunk)
          }
        })(),
      ),
      { truncated },
    )

  const folder = path.join(root, 'save', 'a', 'b')

  it('writes the content, folders created', async () => {
    const filePath = path.join(folder, 'f.txt')
    expect(await saveUploadedFile(filePath, part(['con', 'tenu']))).toBe(true)
    expect(readFileSync(filePath, 'utf8')).toBe('contenu')
  })

  it('a truncated part keeps nothing, the previous content stays', async () => {
    const filePath = path.join(folder, 'f.txt')
    expect(await saveUploadedFile(filePath, part(['tronqué'], true))).toBe(false)
    expect(readdirSync(folder)).toEqual(['f.txt'])
    expect(readFileSync(filePath, 'utf8')).toBe('contenu')
  })

  it('a failed stream leaves no partial file and throws', async () => {
    const filePath = path.join(folder, 'g.txt')
    await expect(saveUploadedFile(filePath, part(['début', new Error('aborted')]))).rejects.toThrow('aborted')
    expect(readdirSync(folder)).toEqual(['f.txt'])
  })
})
