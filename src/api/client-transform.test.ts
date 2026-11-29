import { describe, expect, it } from 'vitest'
import { toClient, toClientDto } from './client-transform'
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

  it('gives a client without any system value the empty ones, never undefined', () => {
    const client = toClient({ id: 'x', createdOn: '2020-01-01T00:00:00.000Z', modifiedOn: '2020-01-01T00:00:00.000Z' })
    expect(client.values).toEqual({
      firstName: '',
      lastName: '',
      gender: '',
      pronoun: '',
      birthDate: null,
      originId: '',
      clientTypeId: '',
      notes: '',
      email: '',
      acceptPublipostage: false,
      mainPhoneNumber: { value: '', messageOption: '' },
      alternatePhoneNumber: { value: '', messageOption: '' },
      address: { civicNumber: '', streetName: '', app: '', city: '', postalCode: '' },
    })
  })

  it('completes a partial address, keeping the given parts', () => {
    const client = toClient({
      id: 'x',
      createdOn: '2020-01-01T00:00:00.000Z',
      modifiedOn: '2020-01-01T00:00:00.000Z',
      address: { city: 'Lévis' },
    })
    expect(client.values.address).toEqual({ civicNumber: '', streetName: '', app: '', city: 'Lévis', postalCode: '' })
  })

  it('completes a partial phone number, keeping the given parts', () => {
    const client = toClient({
      id: 'x',
      createdOn: '2020-01-01T00:00:00.000Z',
      modifiedOn: '2020-01-01T00:00:00.000Z',
      mainPhoneNumber: { messageOption: '1' },
      alternatePhoneNumber: { value: '418-555-0100' },
    })
    expect(client.values.mainPhoneNumber).toEqual({ value: '', messageOption: '1' })
    expect(client.values.alternatePhoneNumber).toEqual({ value: '418-555-0100', messageOption: '' })
  })

  it('keeps the metadata out of the values', () => {
    const client = toClient({
      id: 'x',
      isArchived: true,
      createdOn: '2020-01-01T00:00:00.000Z',
      modifiedOn: '2020-01-02T00:00:00.000Z',
      acceptPublipostageModifiedOn: '2020-01-03T00:00:00.000Z',
      customField: 'kept',
    })
    for (const key of ['id', 'isArchived', 'createdOn', 'modifiedOn', 'acceptPublipostageModifiedOn'])
      expect(client.values, key).not.toHaveProperty(key)
    expect(client.values.customField).toBe('kept')
  })

  it('reads the archived flag, false when absent', () => {
    const base = { id: 'x', createdOn: '2020-01-01T00:00:00.000Z', modifiedOn: '2020-01-01T00:00:00.000Z' }
    expect(toClient({ ...base, isArchived: true }).isArchived).toBe(true)
    expect(toClient({ ...base, isArchived: false }).isArchived).toBe(false)
    expect(toClient(base).isArchived).toBe(false)
  })
})
