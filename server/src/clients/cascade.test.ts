import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { FastifyBaseLogger } from 'fastify'
import { ObjectId } from 'mongodb'
import { afterAll, beforeAll, describe, expect, it, type Mock, vi } from 'vitest'
import type { ClientDocumentDoc, ClientFileDoc, UploadedFileDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient, testClientForm } from '../testing/clients'
import { setupTestApp } from '../testing/test-app'
import { deleteClientFiles } from './cascade'
import { purgeLimit } from './purge'

const uploadRoot = mkdtempSync(path.join(tmpdir(), 'kt-cascade-'))

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000)
const EIGHT_YEARS_AGO = daysAgo(8 * 365)

/** An uploaded file of the client, its content on disk under `uploadRoot` (unless `onDisk` is false). */
const uploadedFile = (clientId: ObjectId, { onDisk = true, modifiedOn = T0 } = {}): UploadedFileDoc => {
  const _id = new ObjectId()
  const uri = `/public/uploaded-files/${_id.toHexString().slice(0, 2)}/${_id.toHexString().slice(2, 4)}/${_id.toHexString()}.pdf`
  if (onDisk) {
    const filePath = path.join(uploadRoot, uri.slice('/public/'.length))
    mkdirSync(path.dirname(filePath), { recursive: true })
    writeFileSync(filePath, 'contenu fictif')
  }
  return {
    _id,
    clientId,
    name: 'rapport.pdf',
    uri,
    documentDate: T0,
    isArchived: false,
    ownerId: new ObjectId(),
    authorName: 'Prénom admin',
    authorRole: 'DIREC',
    createdOn: T0,
    modifiedOn,
  }
}

const contentOf = (file: UploadedFileDoc) => path.join(uploadRoot, file.uri.slice('/public/'.length))

/** A document; `clientId` as the old server stored it: an ObjectId, or the hex string for a non MANDATORY template. */
const document = (clientId: ObjectId | string, modifiedOn = T0): ClientDocumentDoc => ({
  _id: new ObjectId(),
  formId: new ObjectId(),
  clientId,
  status: 'COMPLETE',
  documentDate: T0,
  values: {},
  isArchived: false,
  ownerId: new ObjectId(),
  authorName: 'Prénom admin',
  authorRole: 'DIREC',
  createdOn: T0,
  modifiedOn,
})

describe('client files deletion', () => {
  const app = setupTestApp({ signInRateLimit: 0, uploadRoot })
  const accounts = testAccounts()
  let admin: Inject
  let intervenant: Inject
  let saisie: Inject
  let coordo: Inject

  /**
   * A client file with everything that can be tied to it, linked at both ends of a link; a neighbour linked to it and
   * to a third client file, with its own uploaded file, blocked entry and subscription, which must survive.
   */
  const insertGraph = async (fields: Partial<ClientFileDoc> = {}) => {
    const c = app().collections
    const client = testClient('Camille', 'Tremblay', fields)
    const neighbour = testClient('Léo', 'Gagnon')
    const third = testClient('Zoé', 'Roy')
    const files = [uploadedFile(client._id), uploadedFile(client._id, { onDisk: false })]
    const neighbourFile = uploadedFile(neighbour._id)
    const documents = [document(client._id), document(client._id.toHexString())]
    const neighbourDocument = document(neighbour._id)
    const linkOf = (clientId1: ObjectId, clientId2: ObjectId) => ({
      _id: new ObjectId(),
      clientId1,
      clientId2,
      createdOn: T0,
      modifiedOn: T0,
    })
    const link = linkOf(neighbour._id, client._id)
    const neighbourLink = linkOf(neighbour._id, third._id)
    const notification = (clientId: ObjectId, targetId: ObjectId) => ({
      _id: new ObjectId(),
      type: 'CLIENT_LINK_CREATED' as const,
      clientId,
      formId: null,
      userId: accounts.admin._id,
      targetId,
      isRead: false,
      isArchived: false,
      createdOn: T0,
      modifiedOn: T0,
    })
    await c.clientFiles.insertMany([client, neighbour, third])
    await c.uploadedFiles.insertMany([...files, neighbourFile])
    await c.clientDocuments.insertMany([...documents, neighbourDocument])
    await c.clientLinks.insertMany([link, linkOf(client._id, third._id), neighbourLink])
    await c.notifications.insertMany([
      notification(client._id, documents[0]._id),
      notification(neighbour._id, link._id),
      notification(neighbour._id, neighbourDocument._id),
      notification(neighbour._id, neighbourLink._id),
    ])
    await c.blockedFiles.insertMany(
      [client._id, neighbour._id].map((clientId) => ({
        _id: new ObjectId(),
        userId: accounts.coordo._id,
        clientId,
        createdOn: T0,
        modifiedOn: T0,
      })),
    )
    await c.clientFeedSubscriptions.insertMany(
      [client._id, neighbour._id].map((clientId) => ({
        _id: new ObjectId(),
        clientId,
        userId: accounts.admin._id,
        fromDate: T0,
        isArchived: false,
        createdOn: T0,
        modifiedOn: T0,
      })),
    )
    return { client, neighbour, files, neighbourFile, neighbourDocument, neighbourLink }
  }

  /** What remains tied to the client file (its neighbour's own data apart). */
  const remainsOf = async (clientId: ObjectId) => {
    const c = app().collections
    const anyForm = { $in: [clientId, clientId.toHexString()] }
    return {
      client: await c.clientFiles.countDocuments({ _id: clientId }),
      files: await c.uploadedFiles.countDocuments({ clientId }),
      documents: await c.clientDocuments.countDocuments({ clientId: anyForm }),
      notifications: await c.notifications.countDocuments({ clientId }),
      links: await c.clientLinks.countDocuments({ $or: [{ clientId1: clientId }, { clientId2: clientId }] }),
      blocked: await c.blockedFiles.countDocuments({ clientId }),
      subscriptions: await c.clientFeedSubscriptions.countDocuments({ clientId }),
    }
  }

  const NOTHING = { client: 0, files: 0, documents: 0, notifications: 0, links: 0, blocked: 0, subscriptions: 0 }

  beforeAll(async () => {
    const { userAccounts, formTemplates } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await formTemplates.insertOne(testClientForm())
    ;[admin, intervenant, saisie, coordo] = await Promise.all(
      ['admin', 'intervenant', 'saisie', 'coordo'].map((username) => signIn(app(), username)),
    )
  })

  afterAll(() => {
    rmSync(uploadRoot, { recursive: true, force: true })
  })

  describe('DELETE /client-files', () => {
    it('deletes the client files and everything tied to them, contents on disk included', async () => {
      const { client, neighbour, files, neighbourFile, neighbourDocument, neighbourLink } = await insertGraph()
      const response = await intervenant({
        method: 'DELETE',
        url: '/api/client-files',
        payload: [client._id.toHexString()],
      })
      expect(response.statusCode).toBe(204)
      expect(await remainsOf(client._id)).toEqual(NOTHING)
      expect(existsSync(contentOf(files[0]))).toBe(false)
      const c = app().collections
      // The neighbour keeps its own data (its file on disk, its link to the third one); the notification about the
      // deleted link goes.
      expect(await c.clientFiles.countDocuments({ _id: neighbour._id })).toBe(1)
      expect(await c.clientDocuments.countDocuments({ _id: neighbourDocument._id })).toBe(1)
      expect(await c.uploadedFiles.countDocuments({ _id: neighbourFile._id })).toBe(1)
      expect(existsSync(contentOf(neighbourFile))).toBe(true)
      expect(await c.clientLinks.find({ clientId1: neighbour._id }).toArray()).toEqual([neighbourLink])
      expect(
        await c.notifications
          .find({ clientId: neighbour._id })
          .map(({ targetId }) => targetId)
          .toArray(),
      ).toEqual([neighbourDocument._id, neighbourLink._id])
      expect(await c.blockedFiles.countDocuments({ clientId: neighbour._id })).toBe(1)
      expect(await c.clientFeedSubscriptions.countDocuments({ clientId: neighbour._id })).toBe(1)
    })

    it('an interrupted deletion is completed by running it again', async () => {
      const { client, files } = await insertGraph()
      const { notifications } = app().collections
      const failure = vi.spyOn(notifications, 'deleteMany').mockRejectedValueOnce(new Error('connection lost'))
      const url = '/api/client-files'
      const payload = [client._id.toHexString()]
      const interrupted = await admin({ method: 'DELETE', url, payload })
      failure.mockRestore()
      expect(interrupted.statusCode).toBe(500)
      expect(interrupted.json()).toEqual({ message: 'Internal server error' })
      // Done up to the failure; the client file, deleted last, is still there to run it again.
      expect(existsSync(contentOf(files[0]))).toBe(false)
      expect(await remainsOf(client._id)).toEqual({
        ...NOTHING,
        client: 1,
        notifications: 1,
        links: 2,
        blocked: 1,
        subscriptions: 1,
      })
      const again = await admin({ method: 'DELETE', url, payload })
      expect(again.statusCode).toBe(204)
      expect(await remainsOf(client._id)).toEqual(NOTHING)
    })

    it('ignores the files blocked for the user and unknown ids', async () => {
      const client = testClient('Bloqué', 'Pour-Coordo')
      await app().collections.clientFiles.insertOne(client)
      await app().collections.blockedFiles.insertOne({
        _id: new ObjectId(),
        userId: accounts.intervenant._id,
        clientId: client._id,
        createdOn: T0,
        modifiedOn: T0,
      })
      const blockedIntervenant = await signIn(app(), 'intervenant')
      const payload = [client._id.toHexString(), new ObjectId().toHexString()]
      expect((await blockedIntervenant({ method: 'DELETE', url: '/api/client-files', payload })).statusCode).toBe(204)
      expect((await remainsOf(client._id)).client).toBe(1)
    })

    it('403 without clientFiles.access, 400 without ids', async () => {
      expect(
        (await saisie({ method: 'DELETE', url: '/api/client-files', payload: [new ObjectId().toHexString()] }))
          .statusCode,
      ).toBe(403)
      expect((await admin({ method: 'DELETE', url: '/api/client-files', payload: [] })).statusCode).toBe(400)
    })
  })

  describe('deleteClientFiles', () => {
    const logger = () => ({ info: vi.fn(), warn: vi.fn() }) as unknown as FastifyBaseLogger & { info: Mock }

    it('logs the client files and the number of uploaded files deleted', async () => {
      const { client, files } = await insertGraph()
      const log = logger()
      await deleteClientFiles({ collections: app().collections, uploadRoot, log }, [client._id])
      expect(log.info).toHaveBeenCalledExactlyOnceWith(
        { clientIds: [client._id], files: files.length },
        'client files deleted',
      )
    })

    it('does nothing without ids', async () => {
      const log = logger()
      await deleteClientFiles({ collections: app().collections, uploadRoot, log }, [])
      expect(log.info).not.toHaveBeenCalled()
    })
  })

  describe('purge', () => {
    it('lists the client files unchanged for 7 years (file, documents, uploaded files), deletes them on POST', async () => {
      const { clientFiles, clientDocuments, uploadedFiles } = app().collections
      await clientFiles.deleteMany({})
      const old = testClient('Ancien', 'Dossier', {
        modifiedOn: EIGHT_YEARS_AGO,
        gender: 'F',
        createdOn: EIGHT_YEARS_AGO,
      })
      const recentDocument = testClient('Document', 'Récent', { modifiedOn: EIGHT_YEARS_AGO })
      const recentHexDocument = testClient('Document', 'Chaîne', { modifiedOn: EIGHT_YEARS_AGO })
      const recentFile = testClient('Fichier', 'Récent', { modifiedOn: EIGHT_YEARS_AGO })
      const recent = testClient('Dossier', 'Récent', { modifiedOn: daysAgo(1) })
      await clientFiles.insertMany([old, recentDocument, recentHexDocument, recentFile, recent])
      const oldFile = uploadedFile(old._id, { modifiedOn: EIGHT_YEARS_AGO })
      await clientDocuments.insertMany([
        document(old._id, EIGHT_YEARS_AGO),
        document(recentDocument._id, daysAgo(1)),
        document(recentHexDocument._id.toHexString(), daysAgo(1)),
      ])
      await uploadedFiles.insertMany([oldFile, uploadedFile(recentFile._id, { modifiedOn: daysAgo(1) })])

      const candidates = await admin({ method: 'GET', url: '/api/purge-client-files' })
      expect(candidates.statusCode).toBe(200)
      const expected = [
        {
          id: old._id.toHexString(),
          firstName: 'Ancien',
          lastName: 'Dossier',
          gender: 'F',
          clientTypeId: '1',
          createdOn: EIGHT_YEARS_AGO.toISOString(),
          maxModificationDate: EIGHT_YEARS_AGO.toISOString(),
        },
      ]
      expect(candidates.json()).toEqual(expected)

      const purge = await admin({ method: 'POST', url: '/api/purge-client-files' })
      expect(purge.statusCode).toBe(200)
      expect(purge.json()).toEqual(expected)
      expect(await remainsOf(old._id)).toEqual(NOTHING)
      expect(existsSync(contentOf(oldFile))).toBe(false)
      expect(await clientFiles.countDocuments()).toBe(4)
    })

    it('lists the archived client files as well as the active ones', async () => {
      const { clientFiles } = app().collections
      await clientFiles.deleteMany({})
      const active = testClient('Ancien', 'Actif', { modifiedOn: EIGHT_YEARS_AGO })
      const archived = testClient('Ancien', 'Archivé', { modifiedOn: EIGHT_YEARS_AGO, isArchived: true })
      await clientFiles.insertMany([active, archived])

      const candidates = await admin({ method: 'GET', url: '/api/purge-client-files' })

      expect(candidates.statusCode).toBe(200)
      expect(candidates.json()).toHaveLength(2)
      expect(candidates.json()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: active._id.toHexString() }),
          expect.objectContaining({ id: archived._id.toHexString() }),
        ]),
      )
    })

    it('purgeLimit: 7 years before', () => {
      expect(purgeLimit(new Date('2026-11-03T10:00:00.000Z'))).toEqual(new Date('2019-11-03T10:00:00.000Z'))
    })

    it.each(['GET', 'POST'] as const)('%s needs clientFiles.purge', async (method) => {
      for (const user of [saisie, coordo]) {
        expect((await user({ method, url: '/api/purge-client-files' })).statusCode).toBe(403)
      }
    })
  })
})
