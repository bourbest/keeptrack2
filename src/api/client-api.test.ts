import { describe, expect, it } from 'vitest'
import { toClient, toClientDto } from './client-api'
import { clientFixtures as clients } from './fixtures/clients'

describe('client conversion', () => {
  it('round-trips every client fixture without loss', () => {
    for (const dto of clients) {
      const client = toClient(dto)
      const back = toClientDto(client)
      expect(toClient(back)).toEqual(client)
      for (const key of Object.keys(dto)) expect(back, key).toHaveProperty(key)
    }
  })

  it('splits metadata from values and reads days as DateOnly', () => {
    const dto = clients.find((client) => client.birthDate)!
    const client = toClient(dto)
    expect(client.id).toBe(dto.id)
    expect(client.values).not.toHaveProperty('id')
    expect(client.values).not.toHaveProperty('createdOn')
    expect(client.values.birthDate).toBe(String(dto.birthDate).slice(0, 10))
    expect(client.createdOn).toEqual(new Date(dto.createdOn))
  })

  it('drops the server-computed attributes and fills missing system values', () => {
    const client = toClient({
      id: 'x',
      createdOn: '2020-01-01T00:00:00.000Z',
      modifiedOn: '2020-01-01T00:00:00.000Z',
      firstName: 'Léa',
      clientType: 'Participant',
      fullName: 'Léa X',
      mainPhoneNumber: { value: '418-555-0000' },
      customField: 'kept',
    })
    expect(client.values).not.toHaveProperty('clientType')
    expect(client.values).not.toHaveProperty('fullName')
    expect(client.values.mainPhoneNumber).toEqual({ value: '418-555-0000', messageOption: '' })
    expect(client.values.birthDate).toBeNull()
    expect(client.values.customField).toBe('kept')
    expect(client.acceptPublipostageModifiedOn).toBeNull()
  })
})
