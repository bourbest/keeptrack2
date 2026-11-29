import { describe, expect, it } from 'vitest'
import type { Client } from '@src/types/client'
import { mergeSearchResults, SEARCH_RESULT_COUNT, toClient, toClientDto, toPurgeCandidate } from './client-transform'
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

describe('purge candidate conversion', () => {
  const dto = {
    id: 'p1',
    firstName: 'Léa',
    lastName: 'Roy',
    gender: 'F',
    clientTypeId: '3',
    createdOn: '2020-01-01T00:00:00.000Z',
    maxModificationDate: '2021-02-03T04:05:06.000Z',
    extra: 'kept',
  }

  it('reads the identity, the dates, and keeps only unknown attributes in the passthrough', () => {
    expect(toPurgeCandidate(dto)).toEqual({
      id: 'p1',
      firstName: 'Léa',
      lastName: 'Roy',
      gender: 'F',
      clientTypeId: '3',
      createdOn: new Date('2020-01-01T00:00:00.000Z'),
      lastModifiedOn: new Date('2021-02-03T04:05:06.000Z'),
      passthrough: { extra: 'kept' },
    })
  })

  it('gives empty strings to the missing identity', () => {
    const { firstName: _f, lastName: _l, gender: _g, clientTypeId: _c, ...bare } = dto
    expect(toPurgeCandidate(bare)).toMatchObject({ firstName: '', lastName: '', gender: '', clientTypeId: '' })
  })
})

describe('search results merge', () => {
  const clientNamed = (firstName: string, lastName: string) =>
    ({ id: `${firstName}-${lastName}`, values: { firstName, lastName } }) as unknown as Client

  it('adds the totals and orders both lists together by full name, ignoring accents and case', () => {
    const merged = mergeSearchResults(
      { totalCount: 12, items: [clientNamed('Zoé', 'A'), clientNamed('émile', 'B')] },
      { totalCount: 5, items: [clientNamed('Eva', 'C'), clientNamed('Adam', 'D')] },
    )
    expect(merged.totalCount).toBe(17)
    expect(merged.items.map((c) => c.values.firstName)).toEqual(['Adam', 'émile', 'Eva', 'Zoé'])
  })

  it('keeps only the first results', () => {
    const many = Array.from({ length: SEARCH_RESULT_COUNT }, (_, i) => clientNamed(String.fromCharCode(66 + i), 'X'))
    const merged = mergeSearchResults(
      { totalCount: 10, items: many },
      { totalCount: 1, items: [clientNamed('A', 'A')] },
    )
    expect(merged.items).toHaveLength(SEARCH_RESULT_COUNT)
    expect(merged.items[0].values.firstName).toBe('A')
  })
})

describe('search results order', () => {
  it('does not tell names apart by accent or case, keeping the active ones first', () => {
    const named = (id: string, firstName: string) => ({ id, values: { firstName, lastName: 'X' } }) as unknown as Client
    const merged = mergeSearchResults(
      { totalCount: 1, items: [named('accent', 'é')] },
      { totalCount: 1, items: [named('plain', 'E')] },
    )
    expect(merged.items.map((c) => c.id)).toEqual(['accent', 'plain'])
  })
})
