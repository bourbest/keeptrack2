import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { afterAll, describe, expect, it, vi } from 'vitest'
import type { FastifyBaseLogger } from 'fastify'
import { ObjectId } from 'mongodb'
import {
  isMissing,
  removeUploadedFile,
  removeUploadedFiles,
  replaceFile,
  saveUploadedFile,
  uploadedFilePath,
} from './storage'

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
    // Inside the files folder, but without the /public/uploaded-files/ prefix.
    '/other0/uploaded-files/a.pdf',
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

describe('isMissing', () => {
  it('is true for ENOENT only; null and undefined are not errors to read', () => {
    expect(isMissing(Object.assign(new Error('x'), { code: 'ENOENT' }))).toBe(true)
    expect(isMissing(Object.assign(new Error('x'), { code: 'EPERM' }))).toBe(false)
    expect(isMissing(null)).toBe(false)
    expect(isMissing(undefined)).toBe(false)
  })
})

describe('removeUploadedFiles', () => {
  it('removes the contents; a uri outside the files folder is left in place, with a warning', async () => {
    const inside = { _id: new ObjectId(), uri: '/public/uploaded-files/aa/bb/in.txt' }
    const outside = { _id: new ObjectId(), uri: '/public/index.html' }
    const insidePath = uploadedFilePath(root, inside.uri)!
    mkdirSync(path.dirname(insidePath), { recursive: true })
    writeFileSync(insidePath, 'fictif')
    const warn = vi.fn()
    await removeUploadedFiles({ uploadRoot: root, log: { warn } as unknown as FastifyBaseLogger }, [inside, outside])
    expect(existsSync(insidePath)).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith({ fileId: outside._id, uri: outside.uri }, expect.stringContaining('UPLOAD_ROOT'))
  })
})

describe('replaceFile', () => {
  const failure = (code: string) => Object.assign(new Error(code), { code })
  const delaysMs = [0, 0, 0]

  it('retries while the target is held open (EPERM, EACCES, EBUSY), then renames', async () => {
    const rename = vi
      .fn<(from: string, to: string) => Promise<void>>()
      .mockRejectedValueOnce(failure('EPERM'))
      .mockRejectedValueOnce(failure('EACCES'))
      .mockRejectedValueOnce(failure('EBUSY'))
      .mockResolvedValueOnce()
    await replaceFile('a', 'b', { rename, delaysMs })
    expect(rename).toHaveBeenCalledTimes(4)
  })

  it('gives up after the last delay, with the last error', async () => {
    const rename = vi.fn<(from: string, to: string) => Promise<void>>().mockRejectedValue(failure('EPERM'))
    await expect(replaceFile('a', 'b', { rename, delaysMs })).rejects.toThrow('EPERM')
    expect(rename).toHaveBeenCalledTimes(4)
  })

  it('throws any other error at once', async () => {
    const rename = vi.fn<(from: string, to: string) => Promise<void>>().mockRejectedValue(failure('ENOENT'))
    await expect(replaceFile('a', 'b', { rename, delaysMs })).rejects.toThrow('ENOENT')
    expect(rename).toHaveBeenCalledTimes(1)
  })

  it('has default delays: a held target is retried', async () => {
    const rename = vi
      .fn<(from: string, to: string) => Promise<void>>()
      .mockRejectedValueOnce(failure('EPERM'))
      .mockResolvedValueOnce()
    await replaceFile('a', 'b', { rename })
    expect(rename).toHaveBeenCalledTimes(2)
  })

  it('throws a rejection without an error object at once', async () => {
    const rename = vi.fn<(from: string, to: string) => Promise<void>>().mockRejectedValue(undefined)
    await expect(replaceFile('a', 'b', { rename, delaysMs })).rejects.toBeUndefined()
    expect(rename).toHaveBeenCalledTimes(1)
  })

  it('replaces an existing file', async () => {
    const from = path.join(root, 'from.txt')
    const to = path.join(root, 'to.txt')
    writeFileSync(from, 'nouveau')
    writeFileSync(to, 'ancien')
    await replaceFile(from, to)
    expect(readFileSync(to, 'utf8')).toBe('nouveau')
    expect(existsSync(from)).toBe(false)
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
