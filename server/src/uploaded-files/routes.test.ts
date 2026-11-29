import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ObjectId } from 'mongodb'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { NotificationDoc, UploadedFileDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient, testClientForm } from '../testing/clients'
import { multipart, testFile } from '../testing/files'
import { setupTestApp } from '../testing/test-app'
import { uploadedFilePath } from './storage'

const uploadRoot = mkdtempSync(path.join(tmpdir(), 'kt-files-'))

afterAll(() => {
  rmSync(uploadRoot, { recursive: true, force: true })
})

// 0.01 MB: 10 485 bytes.
const MAX_BYTES = Math.floor(0.01 * 1024 * 1024)

const contentPath = (file: Pick<UploadedFileDoc, 'uri'>) => uploadedFilePath(uploadRoot, file.uri)!

const writeContent = (file: Pick<UploadedFileDoc, 'uri'>, content = 'contenu fictif') => {
  mkdirSync(path.dirname(contentPath(file)), { recursive: true })
  writeFileSync(contentPath(file), content)
}

const notification = (userId: ObjectId, clientId: ObjectId, targetId: ObjectId): NotificationDoc => ({
  _id: new ObjectId(),
  type: 'CLIENT_FILE_CREATED',
  clientId,
  formId: null,
  userId,
  targetId,
  isRead: false,
  isArchived: false,
  createdOn: T0,
  modifiedOn: T0,
})

describe('uploaded files', () => {
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot, maxUploadMb: 0.01 })
  const accounts = testAccounts()
  const camille = testClient('Camille', 'Tremblay')
  const leo = testClient('Léo', 'Gagnon')
  const blocked = testClient('Bloqué', 'Pour-Intervenant')
  const files = {
    report: testFile(camille._id, accounts.intervenant._id, 'Évaluation finale.pdf'),
    scan: testFile(camille._id, accounts.admin._id, 'scan.png', { documentDate: new Date('2023-01-15T00:00:00.000Z') }),
    archived: testFile(camille._id, accounts.admin._id, 'ancien.txt', { isArchived: true }),
    leo: testFile(leo._id, accounts.admin._id, 'leo.txt'),
    blocked: testFile(blocked._id, accounts.admin._id, 'bloque.txt'),
  }
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject
  let coordo: Inject

  beforeAll(async () => {
    const { userAccounts, clientFiles, formTemplates, uploadedFiles, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await formTemplates.insertOne(testClientForm())
    await clientFiles.insertMany([camille, leo, blocked])
    await uploadedFiles.insertMany(Object.values(files))
    await blockedFiles.insertOne({
      _id: new ObjectId(),
      userId: accounts.intervenant._id,
      clientId: blocked._id,
      createdOn: T0,
      modifiedOn: T0,
    })
    ;[admin, intervenant, saisie, coordo] = await Promise.all(
      ['admin', 'intervenant', 'saisie', 'coordo'].map((username) => signIn(app(), username)),
    )
  })

  const fileUrl = (file: Pick<UploadedFileDoc, '_id'>) => `/api/uploaded-files/${file._id.toHexString()}`

  it.each([
    ['GET', '/api/uploaded-files'],
    ['GET', fileUrl(files.report)],
    ['POST', '/api/uploaded-files'],
    ['PUT', fileUrl(files.report)],
    ['PUT', `${fileUrl(files.report)}/content`],
    ['DELETE', '/api/uploaded-files'],
  ] as const)('%s %s needs clientFiles.readContent', async (method, url) => {
    for (const inject of [saisie, coordo]) expect((await inject({ method, url, payload: {} })).statusCode).toBe(403)
  })

  describe('GET', () => {
    it("lists a client file's active files, with the old fields", async () => {
      const response = await admin({ method: 'GET', url: `/api/uploaded-files?clientId=${camille._id.toHexString()}` })
      expect(response.statusCode).toBe(200)
      const body = response.json<{ totalCount: number; entities: { id: string }[] }>()
      expect(body.totalCount).toBe(2)
      expect(body.entities.find(({ id }) => id === files.report._id.toHexString())).toEqual({
        id: files.report._id.toHexString(),
        clientId: camille._id.toHexString(),
        name: 'Évaluation finale.pdf',
        uri: files.report.uri,
        documentDate: '2024-04-30T00:00:00.000Z',
        isArchived: false,
        ownerId: accounts.intervenant._id.toHexString(),
        authorName: 'Prénom intervenant',
        authorRole: 'INTER',
        createdOn: T0.toISOString(),
        modifiedOn: T0.toISOString(),
      })
    })

    it('archived ones on demand, pages', async () => {
      const archived = await admin({ method: 'GET', url: '/api/uploaded-files?isArchived=true' })
      expect(archived.json<{ entities: { id: string }[] }>().entities.map(({ id }) => id)).toEqual([
        files.archived._id.toHexString(),
      ])
      const page = await admin({ method: 'GET', url: '/api/uploaded-files?limit=1&page=2' })
      expect(page.json()).toMatchObject({ totalCount: 4, entities: [expect.anything()] })
    })

    it('leaves out the files of a blocked client file; 403 when asking for it', async () => {
      const all = await intervenant({ method: 'GET', url: '/api/uploaded-files' })
      expect(all.json<{ entities: { id: string }[] }>().entities.map(({ id }) => id)).not.toContain(
        files.blocked._id.toHexString(),
      )
      const response = await intervenant({
        method: 'GET',
        url: `/api/uploaded-files?clientId=${blocked._id.toHexString()}`,
      })
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ message: 'access forbidden' })
    })

    it('400 on an invalid filter or sort', async () => {
      expect((await admin({ method: 'GET', url: '/api/uploaded-files?clientId=nope' })).json()).toMatchObject({
        message: 'Invalid filters parameters',
      })
      expect((await admin({ method: 'GET', url: '/api/uploaded-files?sortby=name' })).json()).toEqual({
        message: 'Invalid pagination parameters',
      })
    })

    it('one by id: 404 unknown or malformed, 403 on a blocked client file', async () => {
      const response = await admin({ method: 'GET', url: fileUrl(files.scan) })
      expect(response.json()).toMatchObject({ id: files.scan._id.toHexString(), name: 'scan.png' })
      expect((await admin({ method: 'GET', url: fileUrl({ _id: new ObjectId() }) })).statusCode).toBe(404)
      expect((await admin({ method: 'GET', url: '/api/uploaded-files/nope' })).statusCode).toBe(404)
      expect((await intervenant({ method: 'GET', url: fileUrl(files.blocked) })).statusCode).toBe(403)
    })
  })

  describe('POST', () => {
    const body = (fields: Record<string, unknown> = {}) => ({
      clientId: leo._id.toHexString(),
      name: 'Plan d’intervention.docx',
      documentDate: '2024-06-03T00:00:00.000Z',
      ...fields,
    })

    it('creates the metadata with the old stored types; uri, author and dates are the server’s', async () => {
      const response = await intervenant({
        method: 'POST',
        url: '/api/uploaded-files',
        payload: body({
          uri: '/public/index.html',
          ownerId: accounts.admin._id.toHexString(),
          authorName: 'Usurpé',
          isArchived: true,
          createdOn: '2000-01-01T00:00:00.000Z',
          extra: 'ignoré',
        }),
      })
      expect(response.statusCode).toBe(200)
      const file = response.json<{ id: string; uri: string }>()
      const hex = file.id
      expect(file).toMatchObject({
        clientId: leo._id.toHexString(),
        name: 'Plan d’intervention.docx',
        documentDate: '2024-06-03T00:00:00.000Z',
        uri: `/public/uploaded-files/${hex.slice(-3)}/${hex.slice(-6, -3)}/${hex}.docx`,
        isArchived: false,
        ownerId: accounts.intervenant._id.toHexString(),
        authorName: 'Prénom intervenant',
        authorRole: 'INTER',
      })
      const stored = await app().collections.uploadedFiles.findOne({ _id: new ObjectId(hex) })
      expect(stored).toEqual({
        _id: new ObjectId(hex),
        name: 'Plan d’intervention.docx',
        clientId: leo._id,
        documentDate: new Date('2024-06-03T00:00:00.000Z'),
        uri: file.uri,
        isArchived: false,
        ownerId: accounts.intervenant._id,
        authorName: 'Prénom intervenant',
        authorRole: 'INTER',
        createdOn: expect.any(Date) as unknown,
        modifiedOn: expect.any(Date) as unknown,
      })
      expect(stored!.createdOn.getTime()).toBeGreaterThan(T0.getTime())
    })

    it.each([
      ['x./../../index.html', '.html'],
      ['archive.tar.gz', '.gz'],
      ['sans extension', ''],
      ['point final.', ''],
      ['a.p d$f', '.pdf'],
      ['long.abcdefghijklmnopqrstuvwxyz', '.abcdefghijklmnop'],
    ])('a new uri keeps a safe extension: %s', async (name, extension) => {
      const response = await admin({ method: 'POST', url: '/api/uploaded-files', payload: body({ name }) })
      const { id, uri } = response.json<{ id: string; uri: string }>()
      expect(uri).toBe(`/public/uploaded-files/${id.slice(-3)}/${id.slice(-6, -3)}/${id}${extension}`)
      expect(uploadedFilePath(uploadRoot, uri)).not.toBeNull()
    })

    it("notifies the client file's followers but the author", async () => {
      const { clientFeedSubscriptions, notifications } = app().collections
      const marie = testClient('Marie', 'Côté')
      await app().collections.clientFiles.insertOne(marie)
      await clientFeedSubscriptions.insertMany(
        [accounts.admin._id, accounts.intervenant._id].map((userId) => ({
          _id: new ObjectId(),
          userId,
          clientId: marie._id,
          fromDate: T0,
          isArchived: false,
          createdOn: T0,
          modifiedOn: T0,
        })),
      )
      const response = await admin({
        method: 'POST',
        url: '/api/uploaded-files',
        payload: body({ clientId: marie._id.toHexString() }),
      })
      const targetId = new ObjectId(response.json<{ id: string }>().id)
      expect(await notifications.find({ targetId }).toArray()).toEqual([
        {
          _id: expect.any(ObjectId) as unknown,
          type: 'CLIENT_FILE_CREATED',
          clientId: marie._id,
          formId: null,
          userId: accounts.intervenant._id,
          targetId,
          isRead: false,
          isArchived: false,
          createdOn: expect.any(Date) as unknown,
          modifiedOn: expect.any(Date) as unknown,
        },
      ])
    })

    it.each([
      ['no name', { name: '' }],
      ['no client', { clientId: undefined }],
      ['a malformed client', { clientId: 'nope' }],
      ['no date', { documentDate: undefined }],
      ['an invalid date', { documentDate: 'demain' }],
    ])('400 with %s', async (_case, fields) => {
      const response = await admin({ method: 'POST', url: '/api/uploaded-files', payload: body(fields) })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
    })

    it('names an invalid date invalid_date', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/uploaded-files',
        payload: body({ documentDate: 'demain' }),
      })
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { documentDate: 'invalid_date' },
      })
    })

    it('403 on a blocked client file, 400 on a missing one', async () => {
      const forbidden = await intervenant({
        method: 'POST',
        url: '/api/uploaded-files',
        payload: body({ clientId: blocked._id.toHexString() }),
      })
      expect(forbidden.statusCode).toBe(403)
      const missing = await admin({
        method: 'POST',
        url: '/api/uploaded-files',
        payload: body({ clientId: new ObjectId().toHexString() }),
      })
      expect(missing.statusCode).toBe(400)
      expect(missing.json()).toEqual({ message: 'Client does not exist' })
    })
  })

  describe('PUT /:id/content', () => {
    const upload = (inject: Inject, file: Pick<UploadedFileDoc, '_id'>, body: ReturnType<typeof multipart>) =>
      inject({ method: 'PUT', url: `${fileUrl(file)}/content`, ...body })

    it('streams the content to its uri (folders created) and records its MIME type', async () => {
      const file = testFile(leo._id, accounts.admin._id, 'rapport.pdf')
      await app().collections.uploadedFiles.insertOne(file)
      const response = await upload(intervenant, file, multipart('%PDF-1.4 fictif', 'rapport.pdf', 'application/pdf'))
      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({ success: true })
      expect(readFileSync(contentPath(file), 'utf8')).toBe('%PDF-1.4 fictif')
      expect(await app().collections.uploadedFiles.findOne({ _id: file._id })).toEqual({
        ...file,
        mimeType: 'application/pdf',
      })
    })

    it('replaces a previous content; an unknown type is not recorded (served by its extension)', async () => {
      const file = testFile(leo._id, accounts.admin._id, 'notes.txt', { mimeType: 'text/plain' })
      await app().collections.uploadedFiles.insertOne(file)
      writeContent(file, 'ancien')
      await upload(admin, file, multipart('nouveau', 'notes.bin', 'application/octet-stream'))
      expect(readFileSync(contentPath(file), 'utf8')).toBe('nouveau')
      expect(await app().collections.uploadedFiles.findOne({ _id: file._id })).toEqual(
        expect.not.objectContaining({ mimeType: expect.anything() as unknown }),
      )
    })

    it.each([
      ['Application/PDF', 'application/pdf'],
      ['text/plain ; charset=utf-8', 'text/plain'],
      ['image/svg+xml', 'image/svg+xml'],
      [`text/${'x'.repeat(122)}`, `text/${'x'.repeat(122)}`],
      [`text/${'x'.repeat(123)}`, undefined],
      ['plain', undefined],
      ['text/', undefined],
      ['a b/c', undefined],
      ['text/pl ain', undefined],
      ['text/plain/extra', undefined],
    ])('records the declared type %j as %j', async (declared, recorded) => {
      const file = testFile(leo._id, accounts.admin._id, 'type.bin')
      await app().collections.uploadedFiles.insertOne(file)
      const response = await upload(admin, file, multipart('x', 'type.bin', declared))
      expect(response.statusCode).toBe(200)
      expect((await app().collections.uploadedFiles.findOne({ _id: file._id }))?.mimeType).toBe(recorded)
    })

    it('413 past MAX_UPLOAD_MB: nothing kept, the previous content stays', async () => {
      const file = testFile(leo._id, accounts.admin._id, 'gros.bin')
      await app().collections.uploadedFiles.insertOne(file)
      writeContent(file, 'précédent')
      const response = await upload(admin, file, multipart(Buffer.alloc(MAX_BYTES + 1, 1), 'gros.bin', 'image/png'))
      expect(response.statusCode).toBe(413)
      expect(response.json()).toEqual({ message: `File too large (${MAX_BYTES} bytes at most)` })
      expect(readFileSync(contentPath(file), 'utf8')).toBe('précédent')
      expect(readdirSync(path.dirname(contentPath(file)))).toEqual([path.basename(contentPath(file))])
      expect((await app().collections.uploadedFiles.findOne({ _id: file._id }))?.mimeType).toBeUndefined()
    })

    it('accepts a content at the limit', async () => {
      const file = testFile(leo._id, accounts.admin._id, 'juste.bin')
      await app().collections.uploadedFiles.insertOne(file)
      const response = await upload(admin, file, multipart(Buffer.alloc(MAX_BYTES, 1), 'juste.bin'))
      expect(response.statusCode).toBe(200)
      expect(readFileSync(contentPath(file))).toHaveLength(MAX_BYTES)
    })

    describe('bounded multipart: one `file` part, no field', () => {
      const BOUNDARY = 'b0undary'
      const filePart = (name: string, filename: string, content: string) =>
        `--${BOUNDARY}\r\nContent-Disposition: form-data; name="${name}"; filename="${filename}"\r\n\r\n${content}\r\n`
      const fieldPart = (name: string, value: string) =>
        `--${BOUNDARY}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`

      const send = async (...parts: string[]) => {
        const file = testFile(leo._id, accounts.admin._id, 'limite.txt')
        await app().collections.uploadedFiles.insertOne(file)
        const response = await admin({
          method: 'PUT',
          url: `${fileUrl(file)}/content`,
          headers: { 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
          payload: `${parts.join('')}--${BOUNDARY}--\r\n`,
        })
        return { response, file }
      }

      const folderOf = (file: UploadedFileDoc) => readdirSync(path.dirname(contentPath(file)))

      it('fields are dropped, whatever their size', async () => {
        const { response, file } = await send(
          fieldPart('name', 'x'.repeat(MAX_BYTES * 2)),
          filePart('file', 'a.txt', 'a'),
        )
        expect(response.statusCode).toBe(200)
        expect(readFileSync(contentPath(file), 'utf8')).toBe('a')
      })

      it('only the first file is written, the next ones discarded', async () => {
        const { response, file } = await send(filePart('file', 'a.txt', 'a'), filePart('file', 'b.txt', 'b'))
        expect(response.statusCode).toBe(200)
        expect(readFileSync(contentPath(file), 'utf8')).toBe('a')
        expect(folderOf(file).filter((name) => name.startsWith(file._id.toHexString()))).toEqual([
          path.basename(contentPath(file)),
        ])
      })

      it('a file part not named `file` → 400, nothing written', async () => {
        const { response, file } = await send(filePart('document', 'a.txt', 'a'))
        expect(response.statusCode).toBe(400)
        expect(response.json()).toEqual({ message: 'No file in the request' })
        expect(existsSync(contentPath(file))).toBe(false)
      })
    })

    it('400 on a missing file or without a file part, 403 on a blocked client file, 404 on a malformed id', async () => {
      const missing = await upload(admin, { _id: new ObjectId() }, multipart('x', 'x.txt'))
      expect(missing.statusCode).toBe(400)
      expect(missing.json()).toEqual({ message: 'File does not exist' })
      const json = await admin({ method: 'PUT', url: `${fileUrl(files.leo)}/content`, payload: { file: 'x' } })
      expect(json.statusCode).toBe(400)
      expect(json.json()).toEqual({ message: 'No file in the request' })
      expect((await upload(intervenant, files.blocked, multipart('x', 'x.txt'))).statusCode).toBe(403)
      expect(existsSync(contentPath(files.blocked))).toBe(false)
      expect(
        (await admin({ method: 'PUT', url: '/api/uploaded-files/nope/content', ...multipart('x', 'x.txt') }))
          .statusCode,
      ).toBe(404)
    })

    it('refuses a legacy uri outside the files folder', async () => {
      const file = testFile(leo._id, accounts.admin._id, 'x', {
        uri: '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f58.x./../../../../index.html',
      })
      await app().collections.uploadedFiles.insertOne(file)
      const warn = vi.fn()
      const child = app().log.child.bind(app().log)
      const spy = vi.spyOn(app().log, 'child').mockImplementation((...args) => {
        const logger = child(...args)
        logger.warn = warn as never
        return logger
      })
      const response = await upload(admin, file, multipart('<script>', 'index.html', 'text/html'))
      spy.mockRestore()
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'Invalid file uri' })
      expect(warn).toHaveBeenCalledWith(
        { fileId: file._id, uri: file.uri },
        'uploaded file outside UPLOAD_ROOT: content refused',
      )
      expect(existsSync(path.join(uploadRoot, 'index.html'))).toBe(false)
    })
  })

  describe('PUT /:id', () => {
    it('renames and re-dates; the rest stays the server’s', async () => {
      const file = testFile(leo._id, accounts.intervenant._id, 'brouillon.pdf', { mimeType: 'application/pdf' })
      await app().collections.uploadedFiles.insertOne(file)
      const response = await admin({
        method: 'PUT',
        url: fileUrl(file),
        payload: {
          ...file,
          id: file._id.toHexString(),
          name: 'Version finale.pdf',
          documentDate: '2024-07-01T00:00:00.000Z',
          uri: '/public/index.html',
          clientId: camille._id.toHexString(),
          ownerId: accounts.admin._id.toHexString(),
          authorName: 'Usurpé',
          isArchived: true,
          createdOn: '2000-01-01T00:00:00.000Z',
          mimeType: 'text/html',
        },
      })
      expect(response.statusCode).toBe(200)
      const stored = await app().collections.uploadedFiles.findOne({ _id: file._id })
      expect(stored).toEqual({
        ...file,
        name: 'Version finale.pdf',
        documentDate: new Date('2024-07-01T00:00:00.000Z'),
        modifiedOn: expect.any(Date) as unknown,
      })
      expect(stored!.modifiedOn.getTime()).toBeGreaterThan(T0.getTime())
      expect(response.json()).toMatchObject({ name: 'Version finale.pdf', uri: file.uri, isArchived: false })
    })

    it('404 unknown, 403 blocked, 400 invalid', async () => {
      const payload = { name: 'x', documentDate: '2024-07-01T00:00:00.000Z' }
      expect((await admin({ method: 'PUT', url: fileUrl({ _id: new ObjectId() }), payload })).statusCode).toBe(404)
      expect((await intervenant({ method: 'PUT', url: fileUrl(files.blocked), payload })).statusCode).toBe(403)
      const invalid = await admin({ method: 'PUT', url: fileUrl(files.leo), payload: { name: '', documentDate: 'x' } })
      expect(invalid.statusCode).toBe(400)
      expect(invalid.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
    })

    it('404 when the file vanishes between the check and the update', async () => {
      const update = vi.spyOn(app().collections.uploadedFiles, 'findOneAndUpdate').mockResolvedValueOnce(null)
      const payload = { name: 'x', documentDate: '2024-07-01T00:00:00.000Z' }
      expect((await admin({ method: 'PUT', url: fileUrl(files.leo), payload })).statusCode).toBe(404)
      update.mockRestore()
    })
  })

  describe('DELETE', () => {
    it('deletes the contents (a missing one skipped), the notifications, then the metadata', async () => {
      const { uploadedFiles, notifications } = app().collections
      const withContent = testFile(leo._id, accounts.admin._id, 'a.txt')
      const withoutContent = testFile(leo._id, accounts.admin._id, 'b.txt')
      const outside = testFile(leo._id, accounts.admin._id, 'c', {
        uri: '/public/uploaded-files/5c/68/5c68cc728942ac414cc80f59.x./../../../../keep.txt',
      })
      const bystander = testFile(leo._id, accounts.admin._id, 'garde.txt')
      await uploadedFiles.insertMany([withContent, withoutContent, outside, bystander])
      writeContent(withContent)
      writeContent(bystander)
      writeFileSync(path.join(uploadRoot, 'keep.txt'), 'hors du dossier')
      const notes = [withContent, withoutContent].map((file) =>
        notification(accounts.intervenant._id, leo._id, file._id),
      )
      await notifications.insertMany(notes)

      const ids = [withContent, withoutContent, outside].map(({ _id }) => _id.toHexString())
      const response = await intervenant({
        method: 'DELETE',
        url: '/api/uploaded-files',
        payload: [...ids, new ObjectId().toHexString()],
      })
      expect(response.statusCode).toBe(204)
      expect(existsSync(contentPath(withContent))).toBe(false)
      expect(existsSync(path.join(uploadRoot, 'keep.txt'))).toBe(true)
      expect(await uploadedFiles.countDocuments({ _id: { $in: ids.map((id) => new ObjectId(id)) } })).toBe(0)
      expect(await notifications.countDocuments({ _id: { $in: notes.map(({ _id }) => _id) } })).toBe(0)
      expect(await uploadedFiles.countDocuments({ _id: bystander._id })).toBe(1)
      expect(existsSync(contentPath(bystander))).toBe(true)
    })

    it('one file of a blocked client file refuses the batch; 400 without ids', async () => {
      const file = testFile(leo._id, accounts.admin._id, 'garde.txt')
      await app().collections.uploadedFiles.insertOne(file)
      writeContent(file)
      const response = await intervenant({
        method: 'DELETE',
        url: '/api/uploaded-files',
        payload: [file._id.toHexString(), files.blocked._id.toHexString()],
      })
      expect(response.statusCode).toBe(403)
      expect(existsSync(contentPath(file))).toBe(true)
      expect(await app().collections.uploadedFiles.countDocuments({ _id: file._id })).toBe(1)
      const empty = await admin({ method: 'DELETE', url: '/api/uploaded-files', payload: [] })
      expect(empty.json()).toEqual({ message: 'no ids provided in the body' })
    })
  })
})
