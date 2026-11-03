import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import { HttpError } from './errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, startsWith } from './lists'
import { setupTestDb } from './testing/test-app'

const SORTS = { fullname: 'fullName' }

const errorOf = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    return error instanceof HttpError ? { status: error.status, message: error.message } : error
  }
  return null
}

describe('pageOptions', () => {
  it('reads page, limit and sort', () => {
    expect(pageOptions({ page: '3', limit: '20', sortby: 'fullname', sortdirection: 'desc' }, SORTS)).toEqual({
      limit: 20,
      skip: 40,
      sort: { fullName: -1 },
    })
    expect(pageOptions({ sortby: 'fullName' }, SORTS)).toEqual({ sort: { fullName: 1 } })
  })

  it('caps the limit at 1000; no limit or 0 is everything, page ignored', () => {
    expect(pageOptions({ limit: '5000' })).toEqual({ limit: 1000 })
    expect(pageOptions({ page: '2' })).toEqual({})
    expect(pageOptions({ limit: '0', page: '2' })).toEqual({})
    expect(pageOptions({ page: '1', limit: '10' })).toEqual({ limit: 10 })
  })

  it('ignores the filters', () => {
    expect(pageOptions({ contains: 'x', isArchived: true })).toEqual({})
  })

  it.each([{ sortby: 'name' }, { limit: '-1' }, { page: 'x' }, { limit: '1.5' }, { sortdirection: 'up' }])(
    'refuses %o',
    (query) => {
      expect(errorOf(() => pageOptions(query, SORTS))).toEqual({
        status: 400,
        message: 'Invalid pagination parameters',
      })
    },
  )
})

describe('archivedFilter', () => {
  it('active ones unless asked', () => {
    expect(archivedFilter({})).toEqual({ isArchived: false })
    expect(archivedFilter({ isArchived: false })).toEqual({ isArchived: false })
    expect(archivedFilter({ isArchived: true })).toEqual({ isArchived: true })
    expect(archivedFilter({ includeArchived: true, isArchived: false })).toEqual({})
  })
})

describe('idsFromBody', () => {
  it('reads the ids', () => {
    const id = new ObjectId()
    expect(idsFromBody([id.toHexString()])).toEqual([id])
  })

  it.each([undefined, [], {}, 'x'])('refuses %o', (body) => {
    expect(errorOf(() => idsFromBody(body))).toEqual({ status: 400, message: 'no ids provided in the body' })
  })

  it('refuses an invalid id', () => {
    expect(errorOf(() => idsFromBody(['nope']))).toEqual({ status: 400, message: 'Invalid id' })
  })
})

describe('startsWith and findPage (fr collation)', () => {
  const { collections } = setupTestDb()
  const names = ['Camille Tremblay', 'Élodie Gagnon', 'eloise Roy', 'Inès Lez', 'Lez Ouellet', 'Zoé Côté', 'Ève Z']

  beforeAll(async () => {
    await collections.userAccounts.insertMany(
      names.map((fullName) => {
        const [firstName, lastName] = fullName.split(' ')
        return {
          _id: new ObjectId(),
          username: fullName,
          passwordHash: '',
          firstName: firstName,
          lastName: lastName,
          fullName,
          organismRole: null,
          roles: [],
          isArchived: false,
          createdOn: new Date(),
          modifiedOn: new Date(),
        }
      }),
    )
  })

  const search = async (text: string, sortdirection = 'asc') =>
    (
      await findPage(
        collections.userAccounts,
        startsWith('fullName', text),
        pageOptions({ sortby: 'fullname', sortdirection }, SORTS),
        (doc) => doc.fullName,
      )
    ).entities

  it('is a case insensitive prefix', async () => {
    expect(await search('camille t')).toEqual(['Camille Tremblay'])
    expect(await search('  CAM ')).toEqual(['Camille Tremblay'])
    expect(await search('Tremblay')).toEqual([])
  })

  it('ignores the accents, as the mock', async () => {
    expect(await search('el')).toEqual(['Élodie Gagnon', 'eloise Roy'])
    expect(await search('é')).toEqual(['Élodie Gagnon', 'eloise Roy', 'Ève Z'])
    expect(await search('ELOÏ')).toEqual(['eloise Roy'])
  })

  it('finds a search ending with z (the old bound did not)', async () => {
    expect(await search('lez')).toEqual(['Lez Ouellet'])
    expect(await search('ève z')).toEqual(['Ève Z'])
  })

  it('matches everything without a search, sorted by the collation', async () => {
    expect(await search('')).toEqual([
      'Camille Tremblay',
      'Élodie Gagnon',
      'eloise Roy',
      'Ève Z',
      'Inès Lez',
      'Lez Ouellet',
      'Zoé Côté',
    ])
    expect((await search('', 'desc'))[0]).toBe('Zoé Côté')
  })

  it('counts the whole match, not the page', async () => {
    const page = await findPage(collections.userAccounts, startsWith('fullName', 'e'), { limit: 1 }, (doc) => doc._id)
    expect(page.totalCount).toBe(3)
    expect(page.entities).toHaveLength(1)
  })
})
