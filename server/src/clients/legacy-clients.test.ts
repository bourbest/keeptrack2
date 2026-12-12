import ExcelJS from 'exceljs'
import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import { type Inject, signIn } from '../testing/accounts'
import {
  LEGACY_CLIENT_IDS,
  LEGACY_DASHES_ID,
  LEGACY_FREE_TEXT_ID,
  LEGACY_PARTIAL_PHONE_ID,
} from '../testing/seed/legacy-clients'
import { createSeed, loadSeed } from '../testing/seed/seed'
import { setupTestApp } from '../testing/test-app'

// The seed's legacy client files (doc/plan/step-15.md, 15.3) through the routes: read, searched, saved, exported.

const NOW = new Date('2026-10-25T12:00:00.000Z')

describe('legacy client files', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  let admin: Inject

  beforeAll(async () => {
    await loadSeed(app().collections, await createSeed(NOW))
    admin = await signIn(app(), 'admin')
  })

  const get = (id: string) => admin({ method: 'GET', url: `/api/client-files/${id}` })
  const stored = (id: string) => app().collections.clientFiles.findOne({ _id: new ObjectId(id) })

  it('reads them as stored: missing keys stay missing, the birth date with its time', async () => {
    for (const id of LEGACY_CLIENT_IDS) expect((await get(id)).statusCode, id).toBe(200)
    const client = (await get(LEGACY_DASHES_ID)).json<Record<string, unknown>>()
    expect(client).not.toHaveProperty('pronoun')
    expect(client).not.toHaveProperty('notes')
    expect(client).not.toHaveProperty('acceptPublipostageModifiedOn')
    expect(client).toMatchObject({ originId: null, birthDate: '1984-03-10T05:00:00.000Z' })
  })

  it('finds compound names by the start of their full name, hyphen and apostrophe included', async () => {
    const search = async (contains: string) => {
      const response = await admin({ method: 'GET', url: '/api/client-files', query: { contains } })
      return response.json<{ entities: { id: string }[] }>().entities.map(({ id }) => id)
    }
    expect(await search('Marie-Ève Gagnon-R')).toEqual([LEGACY_DASHES_ID])
    expect(await search('marie-eve')).toEqual([LEGACY_DASHES_ID])
    expect(await search("Jean-François D'A")).toEqual([LEGACY_FREE_TEXT_ID])
    expect(await search("élise l'heureux")).toEqual([LEGACY_PARTIAL_PHONE_ID])
  })

  it('refuses one sent back as stored on the missing pronoun only (as the old server)', async () => {
    const client = (await get(LEGACY_FREE_TEXT_ID)).json<object>()
    const response = await admin({ method: 'PUT', url: `/api/client-files/${LEGACY_FREE_TEXT_ID}`, payload: client })
    expect(response.statusCode).toBe(400)
    expect(response.json<{ errors: object }>().errors).toEqual({ pronoun: 'required' })
  })

  it('saves one with its pronoun, the free values kept as they are', async () => {
    const client = (await get(LEGACY_PARTIAL_PHONE_ID)).json<Record<string, unknown>>()
    const before = (await stored(LEGACY_PARTIAL_PHONE_ID))!
    const response = await admin({
      method: 'PUT',
      url: `/api/client-files/${LEGACY_PARTIAL_PHONE_ID}`,
      payload: { ...client, pronoun: '2' },
    })
    expect(response.statusCode).toBe(200)
    expect(await stored(LEGACY_PARTIAL_PHONE_ID)).toMatchObject({
      pronoun: '2',
      email: before.email,
      mainPhoneNumber: before.mainPhoneNumber,
      address: before.address,
    })
  })

  it('exports them with empty cells for the missing values', async () => {
    const response = await admin({ method: 'GET', url: '/api/reports/client-list' })
    expect(response.statusCode).toBe(200)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(response.rawPayload as unknown as ExcelJS.Buffer)
    const [sheet] = workbook.worksheets
    const headers = sheet.getRow(1).values as unknown[]
    const rowOf = (id: string) =>
      sheet.getRows(2, sheet.rowCount - 1)!.find((candidate) => (candidate.values as unknown[]).includes(id))!
    const cell = (id: string, header: string) => {
      const index = headers.indexOf(header)
      expect(index, header).toBeGreaterThan(0)
      return rowOf(id).getCell(index).value ?? null
    }

    expect(cell(LEGACY_DASHES_ID, 'Prénom')).toBe('Marie-Ève')
    for (const header of ['Pronom', 'Notes', 'Lieu de résidence', 'Accepte publi. modifié le', 'Courriel', 'Message'])
      expect(cell(LEGACY_DASHES_ID, header), header).toBeNull()
    expect(cell(LEGACY_DASHES_ID, 'adresse - code postal')).toBe('-')
    expect(cell(LEGACY_DASHES_ID, 'Date de naissance')).toEqual(new Date('1984-03-10T05:00:00.000Z'))
    expect(cell(LEGACY_FREE_TEXT_ID, 'Notes')).toBe('Rappeler le lundi\nPréfère le matin')
    expect(cell(LEGACY_FREE_TEXT_ID, 'Téléphone principal')).toBe('418 555-0142 cell')
    expect(cell(LEGACY_PARTIAL_PHONE_ID, 'Téléphone principal')).toBe('1-418-555-0163')
  })
})
