import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import type { FormTemplateDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { setupTestApp } from '../testing/test-app'

const T0 = new Date('2023-01-10T15:00:00.000Z')

/** A template as the frontend sends it (fictitious). */
const templateBody = (fields: Record<string, unknown> = {}) => ({
  name: 'Suivi de rencontre',
  isArchived: false,
  isSystem: false,
  clientLink: 'MANDATORY',
  documentDate: 'SET_BY_USER',
  documentStatus: 'USE_DRAFT',
  documentDateLabels: { fr: 'Date de la rencontre', en: 'Meeting date' },
  preventShortcut: false,
  fields: [
    { id: 'c1', controlType: 'grid', parentId: 'c0', order: 0, columnCount: '2', isSystem: false },
    {
      id: 'k7f3',
      controlType: 'input',
      parentId: 'c1',
      order: 0,
      labels: { fr: 'Objet', en: 'Subject' },
      required: true,
      maxLength: '120',
      customAttribute: { kept: true },
    },
    {
      id: 'p1',
      controlType: 'paragraph',
      parentId: 'c1',
      order: 1,
      labels: {
        fr: '<p class="ql-indent-1">Consignes<br><a href="javascript:steal()">ici</a></p><script>steal()</script>',
        en: '<p onclick="steal()">Instructions</p>',
      },
    },
    {
      id: 'r1',
      controlType: 'radio-list',
      parentId: 'c1',
      order: 2,
      labels: { fr: 'Présence', en: 'Attendance' },
      choices: [
        { id: '1', labels: { fr: 'Oui', en: 'Yes' } },
        { id: '2', labels: { fr: 'Non', en: 'No' }, isArchived: true },
      ],
    },
    { id: 'f1', controlType: 'file', parentId: 'c1', order: 3 },
  ],
  ...fields,
})

const storedTemplate = (fields: Partial<FormTemplateDoc>): FormTemplateDoc => ({
  _id: new ObjectId(),
  name: 'Modèle',
  isArchived: false,
  clientLink: 'NO_LINK',
  documentDate: 'USE_CREATION_DATE',
  documentStatus: 'NO_DRAFT',
  documentDateLabels: { fr: 'Date', en: 'Date' },
  fields: [],
  createdOn: T0,
  modifiedOn: T0,
  ...fields,
})

describe('form templates', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  // The evolution note as initdb stores it: dates as strings, a stray `id`, legacy `preventReport`.
  const system = storedTemplate({
    name: 'Note évolutive',
    isSystem: true,
    preventReport: true,
    createdOn: '2019-05-28T00:00:00.000Z',
    modifiedOn: '2019-05-28T00:00:00.000Z',
  })
  const archived = storedTemplate({ name: 'Ancien formulaire', isArchived: true })
  const inscription = storedTemplate({ name: 'inscription' })
  let admin: Inject
  let saisie: Inject

  const stored = (id: ObjectId | string) =>
    app().collections.formTemplates.findOne({ _id: typeof id === 'string' ? new ObjectId(id) : id })

  beforeAll(async () => {
    await app().collections.userAccounts.insertMany(Object.values(accounts))
    await app().collections.formTemplates.insertMany([system, archived, inscription])
    await app().collections.formTemplates.updateOne({ _id: system._id }, { $set: { id: system._id.toHexString() } })
    ;[admin, saisie] = await Promise.all(['admin', 'saisie'].map((username) => signIn(app(), username)))
  })

  describe('rights', () => {
    it('reads are open to every account', async () => {
      expect((await saisie({ method: 'GET', url: '/api/form-templates' })).statusCode).toBe(200)
      const byId = await saisie({ method: 'GET', url: `/api/form-templates/${system._id.toHexString()}` })
      expect(byId.statusCode).toBe(200)
    })

    it.each([
      ['POST', '/api/form-templates'],
      ['PUT', '/api/form-templates/:id'],
      ['POST', '/api/form-templates/archive'],
      ['POST', '/api/form-templates/restore'],
    ] as const)('%s %s needs formTemplates.manage', async (method, url) => {
      const response = await saisie({ method, url: url.replace(':id', inscription._id.toHexString()), payload: {} })
      expect(response.statusCode).toBe(403)
    })
  })

  describe('GET /form-templates', () => {
    const names = async (query = '') => {
      const response = await saisie({ method: 'GET', url: `/api/form-templates${query}` })
      expect(response.statusCode).toBe(200)
      return response.json<{ entities: { name: string }[] }>().entities.map(({ name }) => name)
    }

    it('active ones by default, archived ones or both on demand', async () => {
      expect(await names()).toEqual(['Note évolutive', 'inscription'])
      expect(await names('?isArchived=true')).toEqual(['Ancien formulaire'])
      expect(await names('?includeArchived=true')).toHaveLength(3)
    })

    it('searches and sorts by name (sortby fullname, as the frontend sends it)', async () => {
      expect(await names('?contains=INSC')).toEqual(['inscription'])
      expect(await names('?includeArchived=true&sortby=fullname')).toEqual([
        'Ancien formulaire',
        'inscription',
        'Note évolutive',
      ])
      expect(await names('?includeArchived=true&sortby=name&sortdirection=desc')).toEqual([
        'Note évolutive',
        'inscription',
        'Ancien formulaire',
      ])
    })

    it('sends the stored template, dates as stored', async () => {
      const response = await saisie({ method: 'GET', url: `/api/form-templates/${system._id.toHexString()}` })
      expect(response.json()).toEqual({
        id: system._id.toHexString(),
        name: 'Note évolutive',
        isArchived: false,
        isSystem: true,
        preventReport: true,
        clientLink: 'NO_LINK',
        documentDate: 'USE_CREATION_DATE',
        documentStatus: 'NO_DRAFT',
        documentDateLabels: { fr: 'Date', en: 'Date' },
        fields: [],
        createdOn: '2019-05-28T00:00:00.000Z',
        modifiedOn: '2019-05-28T00:00:00.000Z',
      })
    })

    it('404 for an unknown or malformed id', async () => {
      const response = await saisie({ method: 'GET', url: `/api/form-templates/${new ObjectId().toHexString()}` })
      expect(response.statusCode).toBe(404)
      const malformed = await admin({ method: 'PUT', url: '/api/form-templates/nope', payload: {} })
      expect(malformed.statusCode).toBe(404)
      expect(malformed.json()).toEqual({ message: 'entity not found' })
    })
  })

  describe('POST /form-templates', () => {
    it('creates a non-system template: nodes as sent, paragraph HTML sanitized, old stored types', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/form-templates',
        payload: templateBody({ isSystem: true, createdOn: '2000-01-01T00:00:00.000Z', unknownRoot: 1 }),
      })
      expect(response.statusCode).toBe(200)
      const body = response.json<{ id: string }>()
      const doc = (await stored(body.id))!
      const sent = templateBody()
      expect(doc).toEqual({
        _id: new ObjectId(body.id),
        name: 'Suivi de rencontre',
        isArchived: false,
        isSystem: false,
        clientLink: 'MANDATORY',
        documentDate: 'SET_BY_USER',
        documentStatus: 'USE_DRAFT',
        documentDateLabels: sent.documentDateLabels,
        preventShortcut: false,
        fields: [
          sent.fields[0],
          sent.fields[1],
          {
            ...sent.fields[2],
            labels: { fr: '<p class="ql-indent-1">Consignes<br><a>ici</a></p>', en: '<p>Instructions</p>' },
          },
          sent.fields[3],
          sent.fields[4],
        ],
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(body).toEqual({
        ...(JSON.parse(JSON.stringify({ ...doc, _id: undefined })) as Record<string, unknown>),
        id: body.id,
        createdOn: (doc.createdOn as Date).toISOString(),
        modifiedOn: (doc.createdOn as Date).toISOString(),
      })
    })

    it('keeps a label as typed (&), a paragraph without labels, a null label', async () => {
      const fields = [
        { id: 'k1', controlType: 'input', order: 0, labels: { fr: 'Objet & détails', en: 'Subject & details' } },
        { id: 'p1', controlType: 'paragraph', order: 1 },
        { id: 'p2', controlType: 'paragraph', order: 2, labels: null },
        { id: 'p3', controlType: 'paragraph', order: 3, labels: { fr: '<p>A &amp; B</p>', en: null } },
      ]
      const response = await admin({ method: 'POST', url: '/api/form-templates', payload: templateBody({ fields }) })
      expect(response.statusCode).toBe(200)
      expect((await stored(response.json<{ id: string }>().id))!.fields).toEqual(fields)
    })

    it('creates an archived template when asked', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/form-templates',
        payload: templateBody({ isArchived: true }),
      })
      expect(response.statusCode).toBe(200)
      expect((await stored(response.json<{ id: string }>().id))!.isArchived).toBe(true)
    })

    it('refuses a template that breaks the rules, by field or node', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/form-templates',
        payload: templateBody({
          name: ' ',
          clientLink: 'SOMETIMES',
          fields: [{ id: 'c1', controlType: 'grid', parentId: 'c0', order: 0, columnCount: 5 }],
        }),
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({
        message: 'Given entity does not respect Schema',
        errors: { name: 'required', clientLink: 'oneOf', 'fields.c1': 'columnCount.withinRange' },
      })
    })

    it('refuses nodes without id or control type', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/form-templates',
        payload: templateBody({ fields: [{ controlType: 'grid' }] }),
      })
      expect(response.statusCode).toBe(400)
    })
  })

  describe('PUT /form-templates/:id', () => {
    const put = (id: ObjectId, payload: Record<string, unknown>) =>
      admin({ method: 'PUT', url: `/api/form-templates/${id.toHexString()}`, payload })

    it('writes the permitted fields only: isSystem, createdOn, isArchived and unknown stored fields stay', async () => {
      const response = await put(system._id, templateBody({ isSystem: false, isArchived: true, preventReport: false }))
      expect(response.statusCode).toBe(200)
      const doc = (await stored(system._id))!
      expect(doc).toMatchObject({
        name: 'Suivi de rencontre',
        isSystem: true,
        isArchived: false,
        preventReport: true,
        id: system._id.toHexString(),
        createdOn: '2019-05-28T00:00:00.000Z',
        clientLink: 'MANDATORY',
      })
      expect(doc.modifiedOn).toBeInstanceOf(Date)
      expect(doc.fields[2].labels).toEqual({
        fr: '<p class="ql-indent-1">Consignes<br><a>ici</a></p>',
        en: '<p>Instructions</p>',
      })
      expect(response.json()).toMatchObject({
        id: system._id.toHexString(),
        isSystem: true,
        modifiedOn: (doc.modifiedOn as Date).toISOString(),
      })
    })

    it('without preventShortcut: the stored value stays', async () => {
      const template = storedTemplate({ preventShortcut: true })
      await app().collections.formTemplates.insertOne(template)
      const { preventShortcut: _, ...payload } = templateBody()
      expect((await put(template._id, payload)).statusCode).toBe(200)
      expect((await stored(template._id))!.preventShortcut).toBe(true)
    })

    it('a non-system template cannot become one', async () => {
      const response = await put(inscription._id, templateBody({ name: 'inscription', isSystem: true }))
      expect(response.statusCode).toBe(200)
      expect((await stored(inscription._id))!.isSystem).toBeUndefined()
    })

    it('refuses an invalid template, 404 for an unknown one', async () => {
      expect((await put(inscription._id, templateBody({ documentDateLabels: { fr: '', en: '' } }))).statusCode).toBe(
        400,
      )
      expect((await put(new ObjectId(), templateBody())).statusCode).toBe(404)
    })
  })

  describe('archive and restore', () => {
    const post = (path: string, ids: ObjectId[]) =>
      admin({ method: 'POST', url: `/api/form-templates/${path}`, payload: ids.map((id) => id.toHexString()) })

    it('refuses to archive a system template, the whole batch untouched', async () => {
      const response = await post('archive', [inscription._id, system._id])
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message: 'A system form cannot be archived' })
      expect((await stored(inscription._id))!.isArchived).toBe(false)
    })

    it('archives then restores (204)', async () => {
      expect((await post('archive', [inscription._id])).statusCode).toBe(204)
      expect((await stored(inscription._id))!.isArchived).toBe(true)
      expect((await post('restore', [inscription._id, archived._id])).statusCode).toBe(204)
      expect((await stored(inscription._id))!.isArchived).toBe(false)
      expect((await stored(archived._id))!.isArchived).toBe(false)
    })
  })
})
