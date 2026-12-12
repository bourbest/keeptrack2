import ExcelJS from 'exceljs'
import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import { type Inject, signIn } from '../testing/accounts'
import { MEETING_FORM_ID } from '../testing/seed/form-templates'
import {
  LEGACY_DOCUMENT_IDS,
  LEGACY_EMPTY_NOTE_ID,
  LEGACY_FALSE_RADIO_ID,
  LEGACY_RESAVABLE_ID,
  LEGACY_SERVER_ERRORS,
} from '../testing/seed/legacy-documents'
import { createSeed, loadSeed } from '../testing/seed/seed'
import { setupTestApp } from '../testing/test-app'

// The seed's legacy documents (doc/plan/step-15.md, 15.1) through the routes: read, saved again, reported.

const NOW = new Date('2026-10-25T12:00:00.000Z')

describe('legacy documents', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  let admin: Inject
  let intervenant: Inject

  beforeAll(async () => {
    await loadSeed(app().collections, await createSeed(NOW))
    admin = await signIn(app(), 'admin')
    intervenant = await signIn(app(), 'intervenant')
  })

  const get = (id: string) => admin({ method: 'GET', url: `/api/client-documents/${id}` })
  const stored = (id: string) => app().collections.clientDocuments.findOne({ _id: new ObjectId(id) })

  it('reads them as stored, an unknown Date as its ISO string', async () => {
    for (const id of LEGACY_DOCUMENT_IDS) expect((await get(id)).statusCode, id).toBe(200)
    const { values } = (await get(LEGACY_FALSE_RADIO_ID)).json<{ values: Record<string, unknown> }>()
    expect(values).toMatchObject({
      c2: '',
      c5: ['2'],
      c8: false,
      c21: true,
      c22: expect.stringMatching(/T00:00/) as string,
    })
  })

  it('refuses one sent back as stored, on its faulty fields (as the old server)', async () => {
    for (const id of LEGACY_DOCUMENT_IDS.filter((candidate) => candidate !== LEGACY_RESAVABLE_ID)) {
      const document = (await get(id)).json<object>()
      // A completed evolution note: its author only.
      const author = id === LEGACY_EMPTY_NOTE_ID ? intervenant : admin
      const response = await author({ method: 'PUT', url: `/api/client-documents/${id}`, payload: document })
      expect(response.statusCode, id).toBe(400)
      expect(response.json<{ errors: object }>().errors, id).toEqual(
        Object.fromEntries(
          Object.entries(LEGACY_SERVER_ERRORS[id]).map(([field, error]) => [`values.${field}`, error]),
        ),
      )
    }
  })

  it('saves one as the form sends it: the choice read, titles as sent, removed fields as stored (15.4)', async () => {
    const before = (await stored(LEGACY_RESAVABLE_ID))!.values
    const document = (await get(LEGACY_RESAVABLE_ID)).json<{ values: Record<string, unknown> }>()
    const values = { ...document.values, c5: '1', c22: String(document.values.c22).slice(0, 10) }
    const response = await admin({
      method: 'PUT',
      url: `/api/client-documents/${LEGACY_RESAVABLE_ID}`,
      payload: { ...document, values },
    })
    expect(response.statusCode).toBe(200)
    expect(before.c22).toBeInstanceOf(Date)
    expect((await stored(LEGACY_RESAVABLE_ID))!.values).toEqual({ ...values, c2: '', c3: '', c22: before.c22 })
  })

  it('reports them', async () => {
    const response = await admin({
      method: 'GET',
      url: `/api/reports/generate?formTemplateId=${MEETING_FORM_ID}&fromDate=2000-01-01T00:00:00.000Z&toDate=2099-12-31T23:59:59.999Z`,
    })
    expect(response.statusCode).toBe(200)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(response.rawPayload as unknown as ExcelJS.Buffer)
    const [sheet] = workbook.worksheets
    const headers = sheet.getRow(1).values as unknown[]
    const row = sheet
      .getRows(2, sheet.rowCount - 1)!
      .find((candidate) => (candidate.values as unknown[]).includes(LEGACY_FALSE_RADIO_ID))!
    const cell = (header: string) => row.getCell(headers.indexOf(header)).value ?? null
    expect(cell('Lieu')).toBe('Domicile')
    expect(cell('Humeur')).toBeNull()
    expect(cell('Accompagnateur')).toBeNull()
    expect(cell('Compte rendu')).toEqual(expect.any(String))
  })
})
