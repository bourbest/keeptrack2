import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ObjectId } from 'mongodb'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SESSION_COOKIE } from '../auth/session'
import type { UploadedFileDoc } from '../db/collections'
import { type Inject, sessionToken, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient, testClientForm } from '../testing/clients'
import { testFile } from '../testing/files'
import { setupTestApp } from '../testing/test-app'
import { uploadedFilePath } from './storage'

const uploadRoot = mkdtempSync(path.join(tmpdir(), 'kt-content-'))
const staticDir = mkdtempSync(path.join(tmpdir(), 'kt-static-'))

afterAll(() => {
  rmSync(uploadRoot, { recursive: true, force: true })
  rmSync(staticDir, { recursive: true, force: true })
})

const writeContent = (file: Pick<UploadedFileDoc, 'uri'>, content: string | Buffer) => {
  const filePath = uploadedFilePath(uploadRoot, file.uri)!
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, content)
}

const accounts = testAccounts()
const camille = testClient('Camille', 'Tremblay')
const blocked = testClient('Bloqué', 'Pour-Intervenant')
const files = {
  pdf: testFile(camille._id, accounts.admin._id, 'Évaluation "finale" (2024).pdf', { mimeType: 'application/pdf' }),
  legacyPng: testFile(camille._id, accounts.admin._id, 'photo.png'),
  unknown: testFile(camille._id, accounts.admin._id, 'données.xyz123'),
  spaced: testFile(camille._id, accounts.admin._id, 'a', {
    uri: '/public/uploaded-files/f58/c80/5c68cc728942ac414cc80f58 copie.txt',
  }),
  noContent: testFile(camille._id, accounts.admin._id, 'fantome.txt'),
  outside: testFile(camille._id, accounts.admin._id, 'x', {
    uri: '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f57.x./../../../../index.html',
  }),
  blocked: testFile(blocked._id, accounts.admin._id, 'bloque.txt'),
}

const seed = async (app: ReturnType<ReturnType<typeof setupTestApp>>) => {
  const { userAccounts, clientFiles, formTemplates, uploadedFiles, blockedFiles } = app.collections
  await userAccounts.insertMany(Object.values(accounts))
  await formTemplates.insertOne(testClientForm())
  await clientFiles.insertMany([camille, blocked])
  await uploadedFiles.insertMany(Object.values(files))
  await blockedFiles.insertOne({
    _id: new ObjectId(),
    userId: accounts.intervenant._id,
    clientId: blocked._id,
    createdOn: T0,
    modifiedOn: T0,
  })
}

beforeAll(() => {
  writeContent(files.pdf, '%PDF-1.4 fictif')
  writeContent(files.legacyPng, Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  writeContent(files.unknown, 'inconnu')
  writeContent(files.spaced, 'espacé')
  writeContent(files.blocked, 'bloqué')
  // Under UPLOAD_ROOT (the old `public`), out of uploaded-files: never served.
  writeFileSync(path.join(uploadRoot, 'index.html'), '<script>hors du dossier</script>')
  // A static file at the same path must never answer in place of the route.
  mkdirSync(path.join(staticDir, 'public', 'uploaded-files'), { recursive: true })
  writeFileSync(path.join(staticDir, 'public', 'uploaded-files', 'statique.txt'), 'statique')
  writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><title>SPA</title>')
})

describe('uploaded file contents (GET /public/uploaded-files/…)', () => {
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot, staticDir })
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject

  beforeAll(async () => {
    await seed(app())
    ;[admin, intervenant, saisie] = await Promise.all(
      ['admin', 'intervenant', 'saisie'].map((username) => signIn(app(), username)),
    )
  })

  it('serves the content: recorded type, name as a download, not cached, sandboxed', async () => {
    const response = await intervenant({ method: 'GET', url: files.pdf.uri })
    expect(response.statusCode).toBe(200)
    expect(response.body).toBe('%PDF-1.4 fictif')
    expect(response.headers).toMatchObject({
      'content-type': 'application/pdf',
      'content-length': '15',
      'content-disposition': "attachment; filename*=UTF-8''%C3%89valuation%20%22finale%22%20%282024%29.pdf",
      'cache-control': 'private, no-store',
      'content-security-policy': "default-src 'none'; sandbox",
      'x-content-type-options': 'nosniff',
    })
  })

  it("an older file's type comes from its extension; octet-stream when unknown", async () => {
    const png = await admin({ method: 'GET', url: files.legacyPng.uri })
    expect(png.headers['content-type']).toBe('image/png')
    expect(png.rawPayload).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    expect((await admin({ method: 'GET', url: files.unknown.uri })).headers['content-type']).toBe(
      'application/octet-stream',
    )
  })

  it('finds a uri the browser sent encoded', async () => {
    const response = await admin({ method: 'GET', url: encodeURI(files.spaced.uri) })
    expect(response.statusCode).toBe(200)
    expect(response.body).toBe('espacé')
  })

  it('401 without a session, before anything else; never the static file nor the SPA', async () => {
    for (const url of [files.pdf.uri, '/public/uploaded-files/statique.txt', '/public/uploaded-files/a/b']) {
      const response = await app().inject({ method: 'GET', url })
      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ message: 'Not authenticated' })
    }
    for (const url of ['/public/uploaded-files', '/public/uploaded-files/']) {
      const response = await app().inject({ method: 'GET', url })
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ message: 'Not found' })
    }
    const forged = await app().inject({ method: 'GET', url: files.pdf.uri, cookies: { [SESSION_COOKIE]: 'x.y.z' } })
    expect(forged.statusCode).toBe(401)
  })

  it('403 without clientFiles.readContent or on a blocked client file', async () => {
    const refused = await saisie({ method: 'GET', url: files.pdf.uri })
    expect(refused.statusCode).toBe(403)
    expect(refused.json()).toEqual({ message: 'Access denied' })
    const blockedFile = await intervenant({ method: 'GET', url: files.blocked.uri })
    expect(blockedFile.statusCode).toBe(403)
    expect(blockedFile.json()).toEqual({ message: 'access forbidden' })
    expect((await admin({ method: 'GET', url: files.blocked.uri })).body).toBe('bloqué')
  })

  it('404 on an unknown uri, a missing content, a static file of the folder', async () => {
    for (const url of [
      '/public/uploaded-files/000/000/000000000000000000000000.pdf',
      files.noContent.uri,
      '/public/uploaded-files/statique.txt',
    ]) {
      const response = await admin({ method: 'GET', url })
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ message: 'entity not found' })
    }
  })

  it('never leaves the files folder', async () => {
    // A legacy uri that leaves the folder, its slashes encoded so the URL keeps its dot segments: its metadata is
    // found, its content refused.
    const legacy = await admin({ method: 'GET', url: files.outside.uri.replaceAll('./', '.%2F') })
    expect(legacy.statusCode).toBe(404)
    expect(legacy.json()).toEqual({ message: 'entity not found' })
    for (const url of ['/public/uploaded-files/..%2F..%2Findex.html', '/public/uploaded-files/..%5C..%5Cindex.html']) {
      const response = await admin({ method: 'GET', url })
      expect(response.statusCode).toBe(404)
      expect(response.body).not.toContain('hors du dossier')
    }
    // Dot segments (encoded too) are resolved by the URL itself: `/index.html`, the SPA's, never UPLOAD_ROOT's.
    for (const url of ['/public/uploaded-files/../../index.html', '/public/uploaded-files/%2e%2e/%2e%2e/index.html']) {
      expect((await admin({ method: 'GET', url })).body).toContain('<title>SPA</title>')
    }
  })
})

describe('uploaded file contents over a listening server', () => {
  const MAX_BYTES = Math.floor(0.01 * 1024 * 1024)
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot, maxUploadMb: 0.01 })
  let baseUrl: string
  let cookie: string

  beforeAll(async () => {
    await seed(app())
    baseUrl = await app().listen({ host: '127.0.0.1', port: 0 })
    cookie = `${SESSION_COOKIE}=${await sessionToken(app(), 'admin')}`
  })

  const upload = (file: UploadedFileDoc, content: Buffer, type: string) => {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(content)], { type }), file.name)
    return fetch(`${baseUrl}/api/uploaded-files/${file._id.toHexString()}/content`, {
      method: 'PUT',
      headers: { cookie },
      body: form,
    })
  }

  it('streams an upload to disk, then the content back', async () => {
    const file = testFile(camille._id, accounts.admin._id, 'image.png')
    await app().collections.uploadedFiles.insertOne(file)
    const content = Buffer.alloc(MAX_BYTES, 7)
    const response = await upload(file, content, 'image/png')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ success: true })

    const download = await fetch(`${baseUrl}${file.uri}`, { headers: { cookie } })
    expect(download.status).toBe(200)
    expect(download.headers.get('content-type')).toBe('image/png')
    expect(Buffer.from(await download.arrayBuffer())).toEqual(content)
  })

  it('413 past MAX_UPLOAD_MB, received by the client; no partial file left', async () => {
    const file = testFile(camille._id, accounts.admin._id, 'trop-gros.bin')
    await app().collections.uploadedFiles.insertOne(file)
    const response = await upload(file, Buffer.alloc(MAX_BYTES * 20, 1), 'application/zip')
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ message: `File too large (${MAX_BYTES} bytes at most)` })
    const filePath = uploadedFilePath(uploadRoot, file.uri)!
    expect(existsSync(filePath)).toBe(false)
    expect(readdirSync(path.dirname(filePath)).filter((name) => name.startsWith(file._id.toHexString()))).toEqual([])
    // The connection is still usable.
    expect((await fetch(`${baseUrl}${files.pdf.uri}`, { headers: { cookie } })).status).toBe(200)
  })
})
