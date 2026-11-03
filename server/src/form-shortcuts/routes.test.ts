import { ObjectId } from 'mongodb'
import { beforeAll, describe, expect, it } from 'vitest'
import type { FormShortcutDoc, FormTemplateDoc } from '../db/collections'
import { type Inject, signIn, testAccounts } from '../testing/accounts'
import { setupTestApp } from '../testing/test-app'

const T0 = new Date('2023-01-10T15:00:00.000Z')

const template = (name: string, fields: Partial<FormTemplateDoc> = {}): FormTemplateDoc => ({
  _id: new ObjectId(),
  name,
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

const labels = (fr: string) => ({ fr, en: `${fr} (en)` })

describe('form shortcuts', () => {
  const app = setupTestApp({ signInRateLimit: 0 })
  const accounts = testAccounts()
  const templates = {
    linked: template('Suivi'),
    free: template('Inscription'),
    other: template('Sondage'),
    archived: template('Ancien', { isArchived: true }),
    prevented: template('Participant', { preventShortcut: true }),
  }
  const existing: FormShortcutDoc = {
    _id: new ObjectId(),
    formTemplateId: templates.linked._id,
    labels: labels('Suivi rapide'),
    isArchived: false,
    createdOn: T0,
    modifiedOn: T0,
  }
  let admin: Inject
  let saisie: Inject

  const post = (formTemplateId: ObjectId, fr = 'Raccourci') =>
    admin({
      method: 'POST',
      url: '/api/form-shortcuts',
      payload: { formTemplateId: formTemplateId.toHexString(), labels: labels(fr), isArchived: true },
    })
  const put = (id: ObjectId, formTemplateId: ObjectId, fr = 'Renommé') =>
    admin({
      method: 'PUT',
      url: `/api/form-shortcuts/${id.toHexString()}`,
      payload: { id: id.toHexString(), formTemplateId: formTemplateId.toHexString(), labels: labels(fr) },
    })
  const stored = (id: ObjectId | string) => app().collections.formShortcuts.findOne({ _id: new ObjectId(id) })

  beforeAll(async () => {
    await app().collections.userAccounts.insertMany(Object.values(accounts))
    await app().collections.formTemplates.insertMany(Object.values(templates))
    await app().collections.formShortcuts.insertOne(existing)
    ;[admin, saisie] = await Promise.all(['admin', 'saisie'].map((username) => signIn(app(), username)))
  })

  describe('rights', () => {
    it('reads are open to every account', async () => {
      const list = await saisie({ method: 'GET', url: '/api/form-shortcuts' })
      expect(list.statusCode).toBe(200)
      expect(list.json()).toEqual({
        totalCount: 1,
        entities: [
          {
            id: existing._id.toHexString(),
            formTemplateId: templates.linked._id.toHexString(),
            labels: labels('Suivi rapide'),
            isArchived: false,
            createdOn: T0.toISOString(),
            modifiedOn: T0.toISOString(),
          },
        ],
      })
      const byId = await saisie({ method: 'GET', url: `/api/form-shortcuts/${existing._id.toHexString()}` })
      expect(byId.json()).toEqual(list.json<{ entities: unknown[] }>().entities[0])
    })

    it.each([
      ['POST', '/api/form-shortcuts'],
      ['PUT', `/api/form-shortcuts/:id`],
      ['DELETE', '/api/form-shortcuts'],
    ] as const)('%s %s needs formTemplates.manage', async (method, url) => {
      const response = await saisie({ method, url: url.replace(':id', existing._id.toHexString()), payload: {} })
      expect(response.statusCode).toBe(403)
    })

    it('404 for an unknown or malformed id', async () => {
      const response = await saisie({ method: 'GET', url: `/api/form-shortcuts/${new ObjectId().toHexString()}` })
      expect(response.statusCode).toBe(404)
      expect((await saisie({ method: 'GET', url: '/api/form-shortcuts/nope' })).statusCode).toBe(404)
    })
  })

  describe('POST', () => {
    it('creates the shortcut with the old stored types', async () => {
      const response = await post(templates.free._id)
      expect(response.statusCode).toBe(200)
      const body = response.json<{ id: string }>()
      expect(await stored(body.id)).toEqual({
        _id: new ObjectId(body.id),
        formTemplateId: templates.free._id,
        labels: labels('Raccourci'),
        isArchived: false,
        createdOn: expect.any(Date) as Date,
        modifiedOn: expect.any(Date) as Date,
      })
      expect(body).toMatchObject({ formTemplateId: templates.free._id.toHexString(), isArchived: false })
    })

    it.each([
      ['an unknown template', () => new ObjectId(), 'form template does not exist'],
      ['an archived template', () => templates.archived._id, 'form template is archived'],
      ['a template that prevents shortcuts', () => templates.prevented._id, 'form template does not allow shortcuts'],
      ['a template that already has one', () => templates.linked._id, 'form template already has a shortcut'],
    ])('refuses %s', async (_case, templateId, message) => {
      const response = await post(templateId())
      expect(response.statusCode).toBe(400)
      expect(response.json()).toEqual({ message })
    })

    it('refuses missing labels', async () => {
      const response = await admin({
        method: 'POST',
        url: '/api/form-shortcuts',
        payload: { formTemplateId: templates.other._id.toHexString(), labels: { fr: 'Seul' } },
      })
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ message: 'Given entity does not respect Schema' })
    })
  })

  describe('PUT', () => {
    it('renames, the target unchanged even once archived', async () => {
      await app().collections.formTemplates.updateOne({ _id: templates.linked._id }, { $set: { isArchived: true } })
      const response = await put(existing._id, templates.linked._id)
      expect(response.statusCode).toBe(200)
      const doc = (await stored(existing._id))!
      expect(doc).toEqual({ ...existing, labels: labels('Renommé'), modifiedOn: expect.any(Date) as Date })
      expect(doc.modifiedOn.getTime()).toBeGreaterThan(T0.getTime())
      expect(response.json()).toMatchObject({ labels: labels('Renommé'), createdOn: T0.toISOString() })
    })

    it('checks a new target', async () => {
      expect((await put(existing._id, templates.archived._id)).json()).toEqual({ message: 'form template is archived' })
      expect((await put(existing._id, templates.free._id)).json()).toEqual({
        message: 'form template already has a shortcut',
      })
      expect((await put(existing._id, templates.other._id)).statusCode).toBe(200)
      expect((await stored(existing._id))!.formTemplateId).toEqual(templates.other._id)
    })

    it('404 for an unknown shortcut', async () => {
      expect((await put(new ObjectId(), templates.other._id)).statusCode).toBe(404)
    })
  })

  describe('DELETE', () => {
    it('deletes the batch (204)', async () => {
      const response = await admin({
        method: 'DELETE',
        url: '/api/form-shortcuts',
        payload: [existing._id.toHexString()],
      })
      expect(response.statusCode).toBe(204)
      expect(await stored(existing._id)).toBeNull()
    })

    it('refuses an empty batch', async () => {
      const response = await admin({ method: 'DELETE', url: '/api/form-shortcuts', payload: [] })
      expect(response.json()).toEqual({ message: 'no ids provided in the body' })
    })
  })
})
