import ExcelJS from 'exceljs'
import { ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it } from 'vitest'
import { type Inject, signIn } from '../testing/accounts'
import { MEETING_FORM_ID } from '../testing/seed/form-templates'
import { LEGACY_TEMPLATE_ID } from '../testing/seed/legacy-templates'
import {
  LONG_GOALS,
  LONG_INPUT,
  LONG_NEXT_STEPS,
  LONG_REPORT,
  LONG_REPORT_LAST_PARAGRAPH,
  LONG_TEXT_INPUT_ID,
  LONG_TEXT_MEETING_ID,
} from '../testing/seed/long-texts'
import { createSeed, loadSeed, type SeedDocuments } from '../testing/seed/seed'
import { setupTestApp } from '../testing/test-app'

// The seed's long texts (doc/plan/step-15.md, 15.5) through the routes: read, saved again, reported.

const NOW = new Date('2026-10-25T12:00:00.000Z')

interface DocumentDto {
  values: Record<string, unknown>
  [key: string]: unknown
}

describe('long texts', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  let seed: SeedDocuments
  let admin: Inject

  beforeEach(async () => {
    seed ??= await createSeed(NOW)
    await loadSeed(app().collections, seed)
    admin ??= await signIn(app(), 'admin')
  })

  const getDocument = async (id: string) =>
    (await admin({ method: 'GET', url: `/api/client-documents/${id}` })).json<DocumentDto>()
  const putDocument = (id: string, payload: object) =>
    admin({ method: 'PUT', url: `/api/client-documents/${id}`, payload })
  const storedValues = async (id: string) =>
    (await app().collections.clientDocuments.findOne({ _id: new ObjectId(id) }))!.values

  /** The report row of `documentId` on `formTemplateId`, by header. */
  const reportRow = async (formTemplateId: string, documentId: string) => {
    const response = await admin({
      method: 'GET',
      url: `/api/reports/generate?formTemplateId=${formTemplateId}&fromDate=2000-01-01T00:00:00.000Z&toDate=2099-12-31T23:59:59.999Z`,
    })
    expect(response.statusCode).toBe(200)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(response.rawPayload as unknown as ExcelJS.Buffer)
    const [sheet] = workbook.worksheets
    const headers = (sheet.getRow(1).values as unknown[]).slice(1)
    const row = sheet
      .getRows(2, sheet.rowCount - 1)!
      .find((candidate) => (candidate.values as unknown[]).includes(documentId))!
    return (header: string) => row.getCell(headers.indexOf(header) + 1).value
  }

  it('sends them as stored: line breaks, 255 characters, the Quill HTML', async () => {
    expect((await getDocument(LONG_TEXT_MEETING_ID)).values).toMatchObject({
      c14: LONG_GOALS,
      c15: LONG_NEXT_STEPS,
      c17: LONG_REPORT,
    })
    expect((await getDocument(LONG_TEXT_INPUT_ID)).values.c101).toBe(LONG_INPUT)
  })

  it('stores them unchanged when sent back as received, the sanitized HTML included', async () => {
    for (const id of [LONG_TEXT_MEETING_ID, LONG_TEXT_INPUT_ID]) {
      const before = await storedValues(id)
      expect((await putDocument(id, await getDocument(id))).statusCode, id).toBe(200)
      expect(await storedValues(id), id).toEqual(before)
    }
  })

  it('stores an edited rich text with its formatting and white space', async () => {
    const document = await getDocument(LONG_TEXT_MEETING_ID)
    const edited = LONG_REPORT.replace(LONG_REPORT_LAST_PARAGRAPH, '<p>Prochaine rencontre le 12.</p>')

    const response = await putDocument(LONG_TEXT_MEETING_ID, {
      ...document,
      values: { ...document.values, c17: edited },
    })

    expect(response.statusCode).toBe(200)
    expect((await storedValues(LONG_TEXT_MEETING_ID)).c17).toBe(edited)
  })

  it('reports the texts as text cells, line breaks kept, and the rich text as plain text', async () => {
    const cell = await reportRow(MEETING_FORM_ID, LONG_TEXT_MEETING_ID)

    expect(cell('Objectifs')).toBe(LONG_GOALS)
    expect(cell('Suites')).toBe(LONG_NEXT_STEPS)
    const report = cell('Compte rendu')
    expect(typeof report).toBe('string')
    expect(report).not.toMatch(/[<>]/)
    expect(report).toMatch(/^Résumé de la rencontre\n+Point 1\. Le participant/)
    expect(report).toContain('Points à surveiller')
    expect(report).toMatch(/Prochaine rencontre à planifier\.$/)
  })

  it('reports the input of 255 characters whole', async () => {
    const cell = await reportRow(LEGACY_TEMPLATE_ID, LONG_TEXT_INPUT_ID)

    expect(cell('Question 1')).toBe(LONG_INPUT)
  })
})
