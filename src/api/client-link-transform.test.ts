import { describe, expect, it } from 'vitest'
import { toClientLink } from './client-link-transform'
import { clientFixtures } from './fixtures/clients'

describe('client link conversion', () => {
  const [first, second] = clientFixtures
  const base = {
    id: 'l1',
    clientId1: first.id,
    clientId2: second.id,
    client: null,
    createdOn: '2024-03-01T10:00:00.000Z',
  }

  it('sees the link from the first end', () => {
    const link = toClientLink(first.id, { ...base, client: second })
    expect(link).toMatchObject({ id: 'l1', clientId: first.id, otherClientId: second.id })
    expect(link.otherClient?.id).toBe(second.id)
    expect(link.createdOn).toEqual(new Date('2024-03-01T10:00:00.000Z'))
  })

  it('sees the link from the second end', () => {
    const link = toClientLink(second.id, { ...base, client: first })
    expect(link).toMatchObject({ clientId: second.id, otherClientId: first.id })
    expect(link.otherClient?.id).toBe(first.id)
  })

  it('has no other client when the file no longer exists', () => {
    expect(toClientLink(first.id, base).otherClient).toBeNull()
  })
})
