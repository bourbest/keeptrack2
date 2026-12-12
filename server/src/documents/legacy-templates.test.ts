import ExcelJS from 'exceljs'
import { ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it } from 'vitest'
import { type Inject, signIn } from '../testing/accounts'
import {
  LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID,
  LEGACY_ORPHAN_DATE_NOTE_ID,
  LEGACY_REPEATED_ID_DOCUMENT_ID,
  LEGACY_REPEATED_ID_MISSING_ID,
  LEGACY_TEMPLATE_DOCUMENT_IDS,
  LEGACY_TEMPLATE_ID,
  REPEATED_NODE_ID,
} from '../testing/seed/legacy-templates'
import { createSeed, loadSeed, type SeedDocuments } from '../testing/seed/seed'
import { setupTestApp } from '../testing/test-app'

// The seed's legacy templates and their documents (doc/plan/step-15.md, 15.4) through the routes: read, saved again by
// the editor and the form, reported.

const NOW = new Date('2026-10-25T12:00:00.000Z')

interface DocumentDto {
  values: Record<string, unknown>
  [key: string]: unknown
}

describe('legacy templates', () => {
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
  const storedDocument = (id: string) => app().collections.clientDocuments.findOne({ _id: new ObjectId(id) })
  const storedTemplate = (id: string) => app().collections.formTemplates.findOne({ _id: new ObjectId(id) })

  it('reads them as stored', async () => {
    for (const id of LEGACY_TEMPLATE_DOCUMENT_IDS) {
      expect((await admin({ method: 'GET', url: `/api/client-documents/${id}` })).statusCode, id).toBe(200)
    }
    const response = await admin({ method: 'GET', url: `/api/form-templates/${LEGACY_TEMPLATE_ID}` })
    const { fields } = response.json<{ fields: Record<string, unknown>[] }>()
    expect(fields.filter((node) => node.id === REPEATED_NODE_ID).map((node) => node.controlType)).toEqual([
      'checkbox',
      'radio-list',
    ])
  })

  it('saves a template sent back as received without changing a node (paragraph HTML, strings, no order)', async () => {
    const before = await storedTemplate(LEGACY_TEMPLATE_ID)
    const template = (await admin({ method: 'GET', url: `/api/form-templates/${LEGACY_TEMPLATE_ID}` })).json<object>()
    const response = await admin({ method: 'PUT', url: `/api/form-templates/${LEGACY_TEMPLATE_ID}`, payload: template })
    expect(response.statusCode).toBe(200)
    const after = await storedTemplate(LEGACY_TEMPLATE_ID)
    expect(after!.fields).toEqual(before!.fields)
    expect(after).toMatchObject({ isSystem: false, createdOn: before!.createdOn })
  })

  it('validates the repeated id by its last node, as the old server: the radio list', async () => {
    const document = await getDocument(LEGACY_REPEATED_ID_DOCUMENT_ID)
    expect(document.values[REPEATED_NODE_ID]).toBe('2')
    expect((await putDocument(LEGACY_REPEATED_ID_DOCUMENT_ID, document)).statusCode).toBe(200)
    expect((await storedDocument(LEGACY_REPEATED_ID_DOCUMENT_ID))!.values).toEqual(
      seed.clientDocuments.find(({ _id }) => _id.toHexString() === LEGACY_REPEATED_ID_DOCUMENT_ID)!.values,
    )

    const missing = await getDocument(LEGACY_REPEATED_ID_MISSING_ID)
    const refused = await putDocument(LEGACY_REPEATED_ID_MISSING_ID, missing)
    expect(refused.statusCode).toBe(400)
    expect(refused.json<{ errors: object }>().errors).toEqual({ [`values.${REPEATED_NODE_ID}`]: 'required' })
    const checked = await putDocument(LEGACY_REPEATED_ID_MISSING_ID, {
      ...missing,
      values: { ...missing.values, [REPEATED_NODE_ID]: true },
    })
    expect(checked.json<{ errors: object }>().errors).toEqual({ [`values.${REPEATED_NODE_ID}`]: 'isOfTypeString' })
    const chosen = { ...missing, values: { ...missing.values, [REPEATED_NODE_ID]: '1' } }
    expect((await putDocument(LEGACY_REPEATED_ID_MISSING_ID, chosen)).statusCode).toBe(200)
  })

  it('saves a document of an archived template', async () => {
    const document = await getDocument(LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID)
    const changed = { ...document, values: { c2: 'Bilan revu.' } }
    expect((await putDocument(LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID, changed)).statusCode).toBe(200)
    expect((await storedDocument(LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID))!.values).toEqual({ c2: 'Bilan revu.' })
  })

  it('keeps the stored value of a removed field, a Date, whatever the form sends back for it', async () => {
    const stored = (await storedDocument(LEGACY_ORPHAN_DATE_NOTE_ID))!.values.c3
    expect(stored).toBeInstanceOf(Date)
    const note = await getDocument(LEGACY_ORPHAN_DATE_NOTE_ID)
    // The form reads any ISO timestamp as a day and sends it back so.
    const day = String(note.values.c3).slice(0, 10)
    const values = { ...note.values, c3: day, minutes: '50', added: 'x' }
    expect((await putDocument(LEGACY_ORPHAN_DATE_NOTE_ID, { ...note, values })).statusCode).toBe(200)
    expect((await storedDocument(LEGACY_ORPHAN_DATE_NOTE_ID))!.values).toEqual({
      ...note.values,
      c3: stored,
      minutes: '50',
      added: 'x',
    })
    const { c3: _c3, ...withoutC3 } = values
    expect((await putDocument(LEGACY_ORPHAN_DATE_NOTE_ID, { ...note, values: withoutC3 })).statusCode).toBe(200)
    expect((await storedDocument(LEGACY_ORPHAN_DATE_NOTE_ID))!.values.c3).toEqual(stored)
  })

  it('reports the repeated id once, by the radio list, and the archived choice', async () => {
    const response = await admin({
      method: 'GET',
      url: `/api/reports/generate?formTemplateId=${LEGACY_TEMPLATE_ID}&fromDate=2000-01-01T00:00:00.000Z&toDate=2099-12-31T23:59:59.999Z`,
    })
    expect(response.statusCode).toBe(200)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(response.rawPayload as unknown as ExcelJS.Buffer)
    const [sheet] = workbook.worksheets
    const headers = (sheet.getRow(1).values as unknown[]).filter(Boolean)
    expect(headers).toContain('Satisfaction')
    expect(headers).not.toContain('Collation prise')
    const row = sheet
      .getRows(2, sheet.rowCount - 1)!
      .find((candidate) => (candidate.values as unknown[]).includes(LEGACY_REPEATED_ID_DOCUMENT_ID))!
    const cell = (header: string) => row.getCell(headers.indexOf(header) + 1).value ?? null
    expect(cell('Satisfaction')).toBe('Neutre')
    expect(cell('Assiduité')).toBe('Irrégulière')
    expect(cell('Transport')).toBe('Autobus')
    expect(cell('Activités - Jardin')).toBe(1)
  })
})
