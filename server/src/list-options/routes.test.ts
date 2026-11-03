import { beforeAll, describe, expect, it } from 'vitest'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { setupTestApp } from '../testing/test-app'

const OPTIONS = [
  { _id: 201, value: 'INTER', listId: 'OrganismRole' as const, name: 'Intervenante' },
  { _id: 202, value: 'BENEV', listId: 'OrganismRole' as const, name: 'Bénévole' },
  { _id: 301, value: 'canCreateClientFiles', listId: 'AppRole' as const, name: 'Créer des dossiers' },
]

describe('list-options', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  let saisie: Inject

  beforeAll(async () => {
    await app().collections.userAccounts.insertMany(Object.values(accounts))
    await app().collections.listOptions.insertMany(OPTIONS)
    saisie = await signIn(app(), 'saisie')
  })

  it('needs a session', async () => {
    const response = await app().inject({ method: 'GET', url: '/api/list-options' })
    expect(response.statusCode).toBe(401)
  })

  it('lists every option to any account, numeric ids', async () => {
    const response = await saisie({ method: 'GET', url: '/api/list-options' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      totalCount: 3,
      entities: OPTIONS.map(({ _id, ...option }) => ({ id: _id, ...option })),
    })
  })

  it('paginates', async () => {
    const response = await saisie({ method: 'GET', url: '/api/list-options?limit=2&page=2' })
    expect(response.json()).toEqual({ totalCount: 3, entities: [expect.objectContaining({ id: 301 })] })
  })

  it('refuses a sort', async () => {
    const response = await saisie({ method: 'GET', url: '/api/list-options?sortby=name' })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ message: 'Invalid pagination parameters' })
  })

  it('is read only', async () => {
    const response = await saisie({ method: 'POST', url: '/api/list-options', payload: {} })
    expect(response.statusCode).toBe(404)
  })
})
