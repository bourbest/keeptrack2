import { randomBytes } from 'node:crypto'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import ExcelJS from 'exceljs'
import { ObjectId } from 'mongodb'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { SESSION_COOKIE } from '../auth/session'
import type { ClientDocumentDoc, FormTemplateDoc } from '../db/collections'
import { type Inject, sessionToken, signIn, testAccounts } from '../testing/accounts'
import { T0, testClient, testClientForm } from '../testing/clients'
import { testDocument, testRegistrationForm } from '../testing/documents'
import { setupTestApp } from '../testing/test-app'

const app = setupTestApp({ signInRateLimit: 0 })

// The registered xlsx type, what browsers and Excel open the download with.
const XLSX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const labels = (fr: string, en: string) => ({ fr, en })

// The client form of the tests, with a choice list that has an archived choice.
const clientForm: FormTemplateDoc = {
  ...testClientForm(),
  fields: [
    ...testClientForm().fields,
    {
      id: 'services',
      controlType: 'checkbox-list',
      parentId: 'c1',
      order: 7,
      labels: labels('Services', 'Services'),
      choices: [
        { id: 's1', labels: labels('Repas', 'Meals') },
        { id: 's2', labels: labels('Transport', 'Transport'), isArchived: true },
      ],
    },
  ],
}

// A template tied to a client file, with every reported control and some that are not.
const meeting: FormTemplateDoc = {
  _id: new ObjectId(),
  name: 'Suivi de l’été / rencontre',
  isArchived: false,
  clientLink: 'MANDATORY',
  documentDate: 'SET_BY_USER',
  documentStatus: 'USE_DRAFT',
  documentDateLabels: labels('Date', 'Date'),
  createdOn: T0,
  modifiedOn: T0,
  fields: [
    { id: 'c1', controlType: 'grid', parentId: 'c0', order: 0, columnCount: 1 },
    { id: 'c2', controlType: 'title', parentId: 'c1', order: 0, labels: labels('Titre', 'Title') },
    { id: 'c3', controlType: 'input', parentId: 'c1', order: 1, labels: labels('Sujet', 'Topic') },
    { id: 'c4', controlType: 'textarea', parentId: 'c1', order: 2, labels: labels('Résumé', 'Summary') },
    { id: 'c5', controlType: 'date', parentId: 'c1', order: 3, labels: labels('Prochaine', 'Next') },
    { id: 'c6', controlType: 'checkbox', parentId: 'c1', order: 4, labels: labels('Urgent', 'Urgent') },
    {
      id: 'c7',
      controlType: 'checkbox-list',
      parentId: 'c1',
      order: 5,
      labels: labels('Thèmes', 'Topics'),
      choices: [
        { id: '1', labels: labels('Logement', 'Housing') },
        { id: '2', labels: labels('Emploi', 'Work'), isArchived: true },
        { id: '3', labels: labels('Santé', 'Health'), isArchived: true },
      ],
    },
    {
      id: 'c8',
      controlType: 'radio-list',
      parentId: 'c1',
      order: 6,
      labels: labels('Lieu', 'Place'),
      choices: [
        { id: 'b', labels: labels('Bureau', 'Office') },
        { id: 'd', labels: labels('Domicile', 'Home') },
      ],
    },
    {
      id: 'c9',
      controlType: 'combobox',
      parentId: 'c1',
      order: 7,
      labels: labels('Durée', 'Length'),
      choices: [{ id: 'h', labels: labels('Une heure', 'One hour') }],
    },
    { id: 'c10', controlType: 'rich-text', parentId: 'c1', order: 8, labels: labels('Notes', 'Notes') },
    { id: 'c11', controlType: 'address', parentId: 'c1', order: 9, labels: labels('Adresse', 'Address') },
    { id: 'c12', controlType: 'table', parentId: 'c1', order: 10, labels: labels('Tableau', 'Table') },
  ],
}

const registration = testRegistrationForm()

// A template whose name is only characters a sheet name forbids.
const unnamed: FormTemplateDoc = { ...registration, _id: new ObjectId(), name: '*?' }

const accounts = testAccounts()
const camille = testClient('Camille', 'Tremblay', {
  notes: '<p>Aime le <strong>jardin</strong></p>',
  acceptPublipostage: true,
  acceptPublipostageModifiedOn: new Date('2024-02-01T15:00:00.000Z'),
  mainPhoneNumber: { value: '418 555-0101' },
  services: ['s1', 's2'],
})
const dominique = testClient('Dominique', 'Roy', { clientTypeId: '2', services: ['s1'] })
const archived = testClient('Ancien', 'Dossier', { isArchived: true })
const blocked = testClient('Bloqué', 'Pour-Tous')
const gone = new ObjectId()

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`)

const documents = {
  complete: testDocument(meeting, accounts.admin._id, camille._id, {
    documentDate: day('2024-01-01'),
    values: {
      c3: 'Logement',
      c4: 'Deux lignes\net plus',
      c5: day('2024-02-15'),
      c6: true,
      c7: ['1', '2'],
      c8: 'd',
      c9: 'h',
      c10: '<p>Première &amp; <em>seconde</em></p><ul><li>point</li></ul>',
      c11: { civicNumber: '12', streetName: 'rue des Érables', app: '3', city: 'Québec', postalCode: 'G1A 1A1' },
      c12: { l1: { k1: 'x' } },
    },
  }),
  draft: testDocument(meeting, accounts.admin._id, dominique._id, {
    status: 'DRAFT',
    documentDate: day('2024-12-31'),
    values: { c3: 'Brouillon' },
  }),
  before: testDocument(meeting, accounts.admin._id, camille._id, { documentDate: day('2023-12-31') }),
  after: testDocument(meeting, accounts.admin._id, camille._id, { documentDate: day('2025-01-01') }),
  archived: testDocument(meeting, accounts.admin._id, camille._id, { isArchived: true }),
  blocked: testDocument(meeting, accounts.admin._id, blocked._id, { values: { c3: 'Bloqué' } }),
  orphan: testDocument(meeting, accounts.admin._id, gone, { values: { c3: 'Orphelin' } }),
  otherTemplate: testDocument(registration, accounts.admin._id, null),
  registration: testDocument(registration, accounts.admin._id, camille._id.toHexString(), { values: { c2: 'Yoga' } }),
  blockedRegistration: testDocument(registration, accounts.admin._id, blocked._id.toHexString(), {
    values: { c2: 'Bloqué' },
  }),
} satisfies Record<string, ClientDocumentDoc>

beforeAll(async () => {
  const { userAccounts, clientFiles, formTemplates, clientDocuments, blockedFiles } = app().collections
  await userAccounts.insertMany(Object.values(accounts))
  await formTemplates.insertMany([clientForm, meeting, registration, unnamed])
  await clientFiles.insertMany([camille, dominique, archived, blocked])
  await clientDocuments.insertMany(Object.values(documents))
  await blockedFiles.insertMany(
    [accounts.coordo, accounts.intervenant].map(({ _id: userId }) => ({
      _id: new ObjectId(),
      userId,
      clientId: blocked._id,
      createdOn: T0,
      modifiedOn: T0,
    })),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** The first sheet of an xlsx file: its name and its rows, as wide as the headers, empty cells as null. */
const readSheet = async (payload: Buffer) => {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(payload as unknown as ExcelJS.Buffer)
  const [sheet] = workbook.worksheets
  const width = sheet.getRow(1).cellCount
  const rows: unknown[][] = []
  sheet.eachRow({ includeEmpty: true }, (row) => {
    rows.push(Array.from({ length: width }, (_, index) => row.getCell(index + 1).value ?? null))
  })
  return { name: sheet.name, headers: rows[0], rows: rows.slice(1) }
}

const query = (parameters: Record<string, string | ObjectId>) =>
  new URLSearchParams(Object.entries(parameters).map(([key, value]) => [key, String(value)])).toString()

const YEAR_2024 = { fromDate: '2024-01-01T00:00:00.000Z', toDate: '2024-12-31T23:59:59.999Z' }

const generate = (as: Inject, parameters: Record<string, string | ObjectId>) =>
  as({ method: 'GET', url: `/api/reports/generate?${query(parameters)}` })

const CLIENT_HEADERS = [
  'Id participant',
  'Prénom',
  'Nom',
  'Naissance',
  'Notes',
  'Type',
  'Courriels',
  'Accepte publi. modifié le',
  'Téléphone',
  'Services - Repas',
  'Services - Transport',
]

const MEETING_HEADERS = [
  'Id document',
  'Sujet',
  'Résumé',
  'Prochaine',
  'Urgent',
  'Thèmes - Logement',
  'Thèmes - Emploi',
  'Lieu',
  'Durée',
  'Notes',
  'Adresse - #',
  'Adresse - rue',
  'Adresse - app',
  'Adresse - ville',
  'Adresse - code postal',
]

/** A text column's cells. */
const columnOf = (rows: unknown[][], index: number) => rows.map((row) => row[index] as string)

const rowOf = (rows: unknown[][], document: ClientDocumentDoc, column: number) =>
  rows.find((row) => row[column] === document._id.toHexString())

describe('GET /reports/generate', () => {
  let admin: Inject
  let coordo: Inject
  beforeAll(async () => {
    admin = await signIn(app(), 'admin')
    coordo = await signIn(app(), 'coordo')
  })

  it('streams the documents of the period as an xlsx file named after the template', async () => {
    const response = await generate(admin, { formTemplateId: meeting._id, ...YEAR_2024 })
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe(XLSX_MIME_TYPE)
    expect(response.headers['content-disposition']).toBe(
      `attachment; filename*=UTF-8''Suivi%20de%20l%E2%80%99%C3%A9t%C3%A9%20%2F%20rencontre.xlsx`,
    )
    expect(response.headers['cache-control']).toBe('private, no-store')
    const { name, headers, rows } = await readSheet(response.rawPayload)
    expect(name).toBe('Suivi de l’été   rencontre')
    // Archived choices: "Transport" is held by a reported client file, "Emploi" by a reported document; "Santé" by none.
    expect(headers).toEqual([...CLIENT_HEADERS, ...MEETING_HEADERS])
    // Both bounds included; archived documents, other templates and periods left out; drafts counted (as before).
    expect(columnOf(rows, CLIENT_HEADERS.length).sort()).toEqual(
      [documents.complete, documents.draft, documents.blocked, documents.orphan]
        .map(({ _id }) => _id.toHexString())
        .sort(),
    )
    expect(rowOf(rows, documents.complete, CLIENT_HEADERS.length)).toEqual([
      camille._id.toHexString(),
      'Camille',
      'Tremblay',
      camille.birthDate,
      'Aime le jardin',
      'Adulte',
      true,
      camille.acceptPublipostageModifiedOn,
      '418 555-0101',
      1,
      1,
      documents.complete._id.toHexString(),
      'Logement',
      'Deux lignes\net plus',
      day('2024-02-15'),
      true,
      1,
      1,
      'Domicile',
      'Une heure',
      'Première & seconde\n * point',
      '12',
      'rue des Érables',
      '3',
      'Québec',
      'G1A 1A1',
    ])
    expect(rowOf(rows, documents.draft, CLIENT_HEADERS.length)?.slice(0, 13)).toEqual([
      dominique._id.toHexString(),
      'Dominique',
      'Roy',
      dominique.birthDate,
      null,
      'Enfant',
      false,
      null,
      null,
      1,
      null,
      documents.draft._id.toHexString(),
      'Brouillon',
    ])
    // A document whose client file is gone: empty client columns.
    expect(rowOf(rows, documents.orphan, CLIENT_HEADERS.length)?.slice(0, CLIENT_HEADERS.length)).toEqual(
      CLIENT_HEADERS.map(() => null),
    )
  })

  it('writes headers and choice labels in the language asked for', async () => {
    const response = await generate(admin, { formTemplateId: meeting._id, ...YEAR_2024, lang: 'en' })
    const { headers, rows } = await readSheet(response.rawPayload)
    expect(headers.slice(0, 2)).toEqual(['Participant id', 'First name'])
    expect(headers).toContain('Accept publi. modified on')
    expect(headers).toContain('Topics - Work')
    expect(headers.slice(-5)).toEqual([
      'Address - #',
      'Address - street',
      'Address - apt',
      'Address - city',
      'Address - postal code',
    ])
    const row = rowOf(rows, documents.complete, CLIENT_HEADERS.length)!
    expect(row).toContain('Home')
    expect(row).toContain('Adult')
  })

  it('writes headers in French when asked for, and reports a one-day period', async () => {
    const response = await generate(admin, {
      formTemplateId: meeting._id,
      fromDate: '2024-01-01T00:00:00.000Z',
      toDate: '2024-01-01T00:00:00.000Z',
      lang: 'fr',
    })
    expect(response.statusCode).toBe(200)
    const { headers, rows } = await readSheet(response.rawPayload)
    expect(headers[0]).toBe('Id participant')
    expect(rows.map((row) => row[CLIENT_HEADERS.length])).toEqual([documents.complete._id.toHexString()])
  })

  it.each([
    ['fr', 'rapport'],
    ['en', 'report'],
  ])('names the sheet of a template without a usable name in %s', async (lang, expected) => {
    const response = await generate(admin, { formTemplateId: unnamed._id, ...YEAR_2024, lang })
    expect(response.statusCode).toBe(200)
    expect((await readSheet(response.rawPayload)).name).toBe(expected)
  })

  it('leaves the drafts out on request, and the archived choices no reported value holds', async () => {
    const response = await generate(admin, {
      formTemplateId: meeting._id,
      ...YEAR_2024,
      excludeIncompleteDocuments: 'true',
      fromDate: '2024-04-01T00:00:00.000Z',
    })
    const { headers, rows } = await readSheet(response.rawPayload)
    expect(headers).not.toContain('Thèmes - Emploi')
    expect(headers).not.toContain('Services - Transport')
    expect(rows.map((row) => row[CLIENT_HEADERS.length - 1])).toEqual(
      [documents.blocked, documents.orphan].map(({ _id }) => _id.toHexString()),
    )
  })

  it('answers the headers alone when no document is in the period', async () => {
    const response = await generate(admin, {
      formTemplateId: meeting._id,
      fromDate: '2030-01-01T00:00:00.000Z',
      toDate: '2030-12-31T23:59:59.999Z',
    })
    const { headers, rows } = await readSheet(response.rawPayload)
    expect(headers).toEqual([
      ...CLIENT_HEADERS.filter((h) => h !== 'Services - Transport'),
      ...MEETING_HEADERS.filter((h) => h !== 'Thèmes - Emploi'),
    ])
    expect(rows).toEqual([])
  })

  it('leaves out the documents of the client files blocked for the user, in both stored forms', async () => {
    const meetingRows = (
      await readSheet((await generate(coordo, { formTemplateId: meeting._id, ...YEAR_2024 })).rawPayload)
    ).rows
    expect(columnOf(meetingRows, CLIENT_HEADERS.length).sort()).toEqual(
      [documents.complete, documents.draft, documents.orphan].map(({ _id }) => _id.toHexString()).sort(),
    )
    const registrationReport = (fromAs: Inject) =>
      generate(fromAs, {
        formTemplateId: registration._id,
        fromDate: '2024-01-01T00:00:00.000Z',
        toDate: YEAR_2024.toDate,
      })
    const { headers, rows } = await readSheet((await registrationReport(coordo)).rawPayload)
    // Not tied to a client file: no client column.
    expect(headers).toEqual(['Id document', 'Activité'])
    expect(rows).toEqual(
      expect.arrayContaining([
        [documents.registration._id.toHexString(), 'Yoga'],
        [documents.otherTemplate._id.toHexString(), 'Suivi'],
      ]),
    )
    expect(rows).toHaveLength(2)
    expect((await readSheet((await registrationReport(admin)).rawPayload)).rows).toHaveLength(3)
  })

  it('needs reports.generate', async () => {
    for (const username of ['saisie', 'intervenant']) {
      const response = await generate(await signIn(app(), username), { formTemplateId: meeting._id, ...YEAR_2024 })
      expect(response.statusCode).toBe(403)
    }
    expect((await app().inject({ method: 'GET', url: `/api/reports/generate?${query(YEAR_2024)}` })).statusCode).toBe(
      401,
    )
  })

  it('refuses invalid parameters before sending anything', async () => {
    const refusal = async (parameters: Record<string, string | ObjectId>) => {
      const response = await generate(admin, parameters)
      expect(response.headers['content-disposition']).toBeUndefined()
      return { status: response.statusCode, body: response.json<Record<string, unknown>>() }
    }
    expect(await refusal(YEAR_2024)).toMatchObject({ status: 400, body: { message: 'Invalid filters parameters' } })
    expect(await refusal({ formTemplateId: 'x', ...YEAR_2024 })).toMatchObject({ status: 400 })
    expect(await refusal({ formTemplateId: meeting._id, ...YEAR_2024, fromDate: 'hier' })).toMatchObject({
      status: 400,
      body: { message: 'Invalid filters parameters', errors: { fromDate: 'date' } },
    })
    expect(await refusal({ formTemplateId: meeting._id, ...YEAR_2024, lang: 'de' })).toMatchObject({ status: 400 })
    expect(
      await refusal({ formTemplateId: meeting._id, ...YEAR_2024, excludeIncompleteDocuments: 'oui' }),
    ).toMatchObject({ status: 400 })
    expect(
      await refusal({ formTemplateId: meeting._id, fromDate: YEAR_2024.toDate, toDate: YEAR_2024.fromDate }),
    ).toEqual({
      status: 400,
      body: { message: 'Invalid filters parameters', code: 'toDateBeforeFromDate', errors: { toDate: 'isGteToField' } },
    })
    expect(await refusal({ formTemplateId: new ObjectId(), ...YEAR_2024 })).toEqual({
      status: 404,
      body: { message: 'form template not found', code: 'formTemplateNotFound' },
    })
    expect(await refusal({ formTemplateId: CLIENT_FORM_ID, ...YEAR_2024 })).toEqual({
      status: 400,
      body: { message: 'The client form has no documents to report', code: 'clientFormNotReportable' },
    })
  })

  it('answers 500 without a file when the cursor fails before anything was sent', async () => {
    vi.spyOn(app().collections.clientDocuments, 'aggregate').mockReturnValueOnce(
      // oxlint-disable-next-line require-yield -- fails before its first document
      (async function* () {
        await nextTurn()
        throw new Error('cursor lost')
      })() as never,
    )
    const response = await generate(admin, { formTemplateId: meeting._id, ...YEAR_2024 })
    expect(response.statusCode).toBe(500)
    expect(response.headers['content-disposition']).toBeUndefined()
    expect(response.json()).toEqual({ message: 'Internal server error' })
  })
})

describe('GET /reports/generate over a listening server', () => {
  let baseUrl: string
  beforeAll(async () => {
    baseUrl = await app().listen({ host: '127.0.0.1', port: 0 })
  })

  /**
   * A cursor of documents that do not compress (the zip reaches the client as they come), with a pause every 20 as a
   * real cursor's `getMore`: endless until `cursor.fail`, then it throws; `cursor.closed` once closed.
   */
  const endlessCursor = () => {
    const cursor = { fail: false, closed: false }
    vi.spyOn(app().collections.clientDocuments, 'aggregate').mockReturnValueOnce(
      (async function* () {
        try {
          for (let index = 0; !cursor.fail && index < 200_000; index++) {
            yield testDocument(meeting, accounts.admin._id, camille._id, {
              values: { c3: randomBytes(300).toString('base64') },
            })
            if (index % 20 === 0) await nextTurn()
          }
          throw new Error('cursor lost')
        } finally {
          cursor.closed = true
        }
      })() as never,
    )
    return cursor
  }

  const download = async (signal?: AbortSignal) =>
    fetch(`${baseUrl}/api/reports/generate?${query({ formTemplateId: meeting._id, ...YEAR_2024 })}`, {
      headers: { cookie: `${SESSION_COOKIE}=${await sessionToken(app(), 'admin')}` },
      signal,
    })

  it('interrupts the download when the cursor fails once the file has started', async () => {
    const cursor = endlessCursor()
    const response = await download()
    expect(response.status).toBe(200)
    cursor.fail = true
    await expect(response.arrayBuffer()).rejects.toThrow()
    expect(cursor.closed).toBe(true)
  })

  it('closes the cursor when the client goes away', async () => {
    const cursor = endlessCursor()
    const abort = new AbortController()
    const response = await download(abort.signal)
    expect(response.status).toBe(200)
    abort.abort()
    await vi.waitFor(() => expect(cursor.closed).toBe(true))
    expect(cursor.fail).toBe(false)
  })
})

describe('GET /reports/client-list', () => {
  it('streams the active client files, without the blocked ones', async () => {
    const intervenant = await signIn(app(), 'intervenant')
    const response = await intervenant({ method: 'GET', url: '/api/reports/client-list' })
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe(XLSX_MIME_TYPE)
    expect(response.headers['content-disposition']).toBe(`attachment; filename*=UTF-8''participants.xlsx`)
    const { name, headers, rows } = await readSheet(response.rawPayload)
    expect(name).toBe('participants')
    expect(headers).toEqual(CLIENT_HEADERS)
    expect(columnOf(rows, 1).sort()).toEqual(['Camille', 'Dominique'])
    expect(rows.find((row) => row[1] === 'Camille')).toEqual([
      camille._id.toHexString(),
      'Camille',
      'Tremblay',
      camille.birthDate,
      'Aime le jardin',
      'Adulte',
      true,
      camille.acceptPublipostageModifiedOn,
      '418 555-0101',
      1,
      1,
    ])

    const admin = await signIn(app(), 'admin')
    const all = await readSheet((await admin({ method: 'GET', url: '/api/reports/client-list?lang=en' })).rawPayload)
    expect(all.headers.slice(0, 3)).toEqual(['Participant id', 'First name', 'Last name'])
    expect(columnOf(all.rows, 1).sort()).toEqual(['Bloqué', 'Camille', 'Dominique'])
  })

  it('needs clientFiles.readContent', async () => {
    for (const username of ['saisie', 'coordo']) {
      const as = await signIn(app(), username)
      expect((await as({ method: 'GET', url: '/api/reports/client-list' })).statusCode).toBe(403)
    }
  })
})
