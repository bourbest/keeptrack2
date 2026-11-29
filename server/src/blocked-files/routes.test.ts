import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { type FindCursor, ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { ClientFileDoc, FormTemplateDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { setupTestApp } from '../testing/test-app'

const T0 = new Date('2024-05-01T12:00:00.000Z')

const client = (firstName: string, lastName: string, clientTypeId: string): ClientFileDoc => ({
  _id: new ObjectId(),
  firstName,
  lastName,
  fullName: `${firstName} ${lastName}`,
  isArchived: false,
  clientTypeId,
  birthDate: new Date('1990-04-12T00:00:00.000Z'),
  createdOn: T0,
  modifiedOn: T0,
})

// The client form's `clientTypeId` node only: enough for the labels.
const clientForm: FormTemplateDoc = {
  _id: new ObjectId(CLIENT_FORM_ID),
  name: 'Participant',
  isArchived: false,
  isSystem: true,
  clientLink: 'NO_LINK',
  documentDate: 'USE_CREATION_DATE',
  documentStatus: 'NO_DRAFT',
  documentDateLabels: { fr: 'Date de création', en: 'Creation date' },
  fields: [
    {
      id: 'clientTypeId',
      controlType: 'combobox',
      parentId: 'c1',
      order: 0,
      choices: [
        { id: '1', labels: { fr: 'Adulte', en: 'Adult' } },
        { id: '2', labels: { fr: 'Enfant', en: 'Child' } },
      ],
    },
  ],
}

describe('blocked files', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const clients = [client('Camille', 'Tremblay', '1'), client('Léo', 'Gagnon', '2'), client('Zoé', 'Roy', '9')]
  const deletedClientId = new ObjectId()
  let admin: Inject
  let intervenant: Inject

  const url = (userId: ObjectId) => `/api/accounts/${userId.toHexString()}/blocked-files`
  const blockedOf = (userId: ObjectId) => app().collections.blockedFiles.find({ userId }).toArray()

  beforeAll(async () => {
    const { userAccounts, clientFiles, formTemplates, blockedFiles } = app().collections
    await userAccounts.insertMany(Object.values(accounts))
    await clientFiles.insertMany(clients)
    await formTemplates.insertOne(clientForm)
    await blockedFiles.insertMany(
      [clients[0]._id, deletedClientId].map((clientId) => ({
        _id: new ObjectId(),
        userId: accounts.saisie._id,
        clientId,
        createdOn: T0,
        modifiedOn: T0,
      })),
    )
    ;[admin, intervenant] = await Promise.all(['admin', 'intervenant'].map((username) => signIn(app(), username)))
  })

  it.each(['GET', 'POST', 'DELETE'] as const)('%s needs accounts.manage', async (method) => {
    const response = await intervenant({ method, url: url(accounts.saisie._id), payload: [] })
    expect(response.statusCode).toBe(403)
  })

  describe('GET', () => {
    it('joins each client file with its type label, null once deleted', async () => {
      const response = await admin({ method: 'GET', url: url(accounts.saisie._id) })
      expect(response.statusCode).toBe(200)
      const [first, orphan] = response.json<Record<string, unknown>[]>()
      expect(first).toEqual({
        id: expect.any(String) as string,
        userId: accounts.saisie._id.toHexString(),
        clientId: clients[0]._id.toHexString(),
        createdOn: T0.toISOString(),
        modifiedOn: T0.toISOString(),
        client: {
          id: clients[0]._id.toHexString(),
          firstName: 'Camille',
          lastName: 'Tremblay',
          isArchived: false,
          clientTypeId: '1',
          clientType: 'Adulte',
          birthDate: '1990-04-12T00:00:00.000Z',
          createdOn: T0.toISOString(),
          modifiedOn: T0.toISOString(),
        },
      })
      expect(orphan).toMatchObject({ clientId: deletedClientId.toHexString(), client: null })
    })

    it('reads only the blocked client files', async () => {
      const { clientFiles } = app().collections
      const original = clientFiles.find.bind(clientFiles)
      const reads: FindCursor<ClientFileDoc>[] = []
      const spy = vi.spyOn(clientFiles, 'find').mockImplementation((...args: Parameters<typeof original>) => {
        const cursor = original(...args)
        reads.push(cursor.clone())
        return cursor
      })
      await admin({ method: 'GET', url: url(accounts.saisie._id) })
      spy.mockRestore()
      expect(reads).toHaveLength(1)
      expect((await reads[0].toArray()).map(({ _id }) => _id)).toEqual([clients[0]._id])
    })

    it('an account without blocked files: []', async () => {
      const response = await admin({ method: 'GET', url: url(accounts.coordo._id) })
      expect(response.json()).toEqual([])
    })
  })

  describe('POST', () => {
    it('blocks for the account of the URL, whatever the body says, with the old stored types', async () => {
      const response = await admin({
        method: 'POST',
        url: url(accounts.intervenant._id),
        payload: { userId: accounts.admin._id.toHexString(), clientId: clients[1]._id.toHexString() },
      })
      expect(response.statusCode).toBe(200)
      const [stored] = await blockedOf(accounts.intervenant._id)
      expect(stored).toEqual({
        _id: expect.any(ObjectId) as ObjectId,
        userId: accounts.intervenant._id,
        clientId: clients[1]._id,
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(response.json()).toEqual({
        id: stored._id.toHexString(),
        userId: accounts.intervenant._id.toHexString(),
        clientId: clients[1]._id.toHexString(),
        createdOn: stored.createdOn.toISOString(),
        modifiedOn: stored.createdOn.toISOString(),
      })
      expect(await blockedOf(accounts.admin._id)).toEqual([])
    })

    it('refuses a client file already blocked for the account', async () => {
      const response = await admin({
        method: 'POST',
        url: url(accounts.saisie._id),
        payload: { clientId: clients[0]._id.toHexString() },
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'This client file is already blocked' })
      expect(await blockedOf(accounts.saisie._id)).toHaveLength(2)
    })

    it('refuses an unknown client file', async () => {
      const response = await admin({
        method: 'POST',
        url: url(accounts.saisie._id),
        payload: { clientId: new ObjectId().toHexString() },
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'client does not exist' })
    })

    it('404 for an unknown account', async () => {
      const response = await admin({
        method: 'POST',
        url: url(new ObjectId()),
        payload: { clientId: clients[2]._id.toHexString() },
      })
      expect(response.statusCode).toBe(404)
    })

    it('400 without a valid clientId', async () => {
      const response = await admin({ method: 'POST', url: url(accounts.saisie._id), payload: { clientId: 'x' } })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { clientId: 'objectId' },
      })
    })
  })

  describe('DELETE', () => {
    it('unblocks the URL account’s ones only (204)', async () => {
      const [saisieBlocked] = await blockedOf(accounts.saisie._id)
      const [intervenantBlocked] = await blockedOf(accounts.intervenant._id)
      const response = await admin({
        method: 'DELETE',
        url: url(accounts.saisie._id),
        payload: [saisieBlocked._id.toHexString(), intervenantBlocked._id.toHexString()],
      })
      expect(response.statusCode).toBe(204)
      expect(await blockedOf(accounts.saisie._id)).toHaveLength(1)
      expect(await blockedOf(accounts.intervenant._id)).toHaveLength(1)
    })

    it('refuses an empty batch', async () => {
      const response = await admin({ method: 'DELETE', url: url(accounts.saisie._id), payload: [] })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'no ids provided in the body' })
    })
  })
})
