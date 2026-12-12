import ExcelJS from 'exceljs'
import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import { type Inject, signIn } from '../testing/accounts'
import { MEETING_FORM_ID } from '../testing/seed/form-templates'
import { createSeed, loadSeed } from '../testing/seed/seed'
import { TIMED_AFTERNOON_ID, TIMED_NOON_ID } from '../testing/seed/timed-documents'
import { setupTestApp } from '../testing/test-app'

// The seed's days stored with a time (doc/plan/step-15.md, 15.2) through the routes: read, reported, saved again.

const NOW = new Date('2026-10-25T12:00:00.000Z')

interface DocumentDto {
  clientId: string
  documentDate: string
  values: Record<string, unknown>
}

describe('documents dated with a time', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  let admin: Inject

  beforeAll(async () => {
    await loadSeed(app().collections, await createSeed(NOW))
    admin = await signIn(app(), 'admin')
  })

  const get = async (id: string) =>
    (await admin({ method: 'GET', url: `/api/client-documents/${id}` })).json<DocumentDto>()
  const stored = (id: string) => app().collections.clientDocuments.findOne({ _id: new ObjectId(id) })

  /** The ids of the meeting documents the report keeps for `[fromDate, toDate]`, as the frontend sends the bounds. */
  const reported = async (fromDay: string, toDay: string) => {
    const response = await admin({
      method: 'GET',
      url: `/api/reports/generate?formTemplateId=${MEETING_FORM_ID}&fromDate=${fromDay}T00:00:00.000Z&toDate=${toDay}T23:59:59.999Z`,
    })
    expect(response.statusCode).toBe(200)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(response.rawPayload as unknown as ExcelJS.Buffer)
    const [sheet] = workbook.worksheets
    const headers = sheet.getRow(1).values as unknown[]
    const rows = sheet.rowCount > 1 ? sheet.getRows(2, sheet.rowCount - 1)! : []
    return {
      ids: rows.map((row) => row.getCell(headers.indexOf('Id document')).value),
      nextFollowUp: rows.map((row) => row.getCell(headers.indexOf('Prochain suivi')).value),
    }
  }

  it('sends them with their stored time: the frontend reads the UTC day', async () => {
    expect(await get(TIMED_AFTERNOON_ID)).toMatchObject({
      documentDate: '2019-06-14T20:45:00.000Z',
      values: { c6: '2024-06-14T04:00:00.000Z' },
    })
    expect((await get(TIMED_NOON_ID)).values.c6).toBe('2024-01-12T05:00:00.000Z')
  })

  it('reports a document dated on either bound of the period, whatever its time', async () => {
    expect((await reported('2019-06-14', '2019-06-14')).ids).toEqual([TIMED_AFTERNOON_ID])
    expect((await reported('2019-03-08', '2019-03-08')).ids).toEqual([TIMED_NOON_ID])
    expect((await reported('2019-03-09', '2019-06-13')).ids).toEqual([])
    const ids = (await reported('2019-01-01', '2019-12-31')).ids.map(String)
    expect(ids.toSorted((a, b) => a.localeCompare(b))).toEqual([TIMED_AFTERNOON_ID, TIMED_NOON_ID])
  })

  it('reports a date value as stored: Excel shows its UTC day', async () => {
    const { nextFollowUp } = await reported('2019-06-14', '2019-06-14')
    expect(nextFollowUp).toEqual([new Date('2024-06-14T04:00:00.000Z')])
  })

  it('sorts by the stored timestamp, consistent with the UTC days', async () => {
    const { clientId } = await get(TIMED_AFTERNOON_ID)
    const response = await admin({
      method: 'GET',
      url: `/api/client-documents?clientId=${clientId}&sortby=documentDate&sortdirection=desc`,
    })
    expect(response.statusCode).toBe(200)
    const days = response
      .json<{ entities: DocumentDto[] }>()
      .entities.map(({ documentDate }) => documentDate.slice(0, 10))
    expect(days).toEqual(days.toSorted().toReversed())
    // The note of June 14 at 23 h 30 in Montreal is on its UTC day, June 15.
    expect(days[0]).toBe('2019-06-15')
  })

  it('keeps the day when saved again as the form sends it (the day at UTC midnight, a date value as its day)', async () => {
    const document = await get(TIMED_AFTERNOON_ID)
    const response = await admin({
      method: 'PUT',
      url: `/api/client-documents/${TIMED_AFTERNOON_ID}`,
      payload: {
        ...document,
        documentDate: '2019-06-14T00:00:00.000Z',
        values: { ...document.values, c6: '2024-06-14' },
      },
    })
    expect(response.statusCode).toBe(200)
    const saved = (await stored(TIMED_AFTERNOON_ID))!
    expect(saved.documentDate).toEqual(new Date('2019-06-14T00:00:00.000Z'))
    expect(saved.values.c6).toEqual(new Date('2024-06-14T00:00:00.000Z'))
    expect((await reported('2019-06-14', '2019-06-14')).ids).toEqual([TIMED_AFTERNOON_ID])
  })
})
