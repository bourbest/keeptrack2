import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { requirePermission } from '../auth/guards'
import { codecs } from '../db/codecs'
import type { Collections, FormShortcutDoc } from '../db/collections'
import { zObjectId } from '../db/convert'
import { badRequest, notFound } from '../errors'
import { findPage, idsFromBody, pageOptions } from '../lists'

const requiredText = z.string().refine((value) => value.trim() !== '', 'required')

// `isArchived` is dead data (always false: no route, filter nor screen): ignored, as the dates.
const shortcutSchema = z.object({
  formTemplateId: zObjectId,
  labels: z.object({ fr: requiredText, en: requiredText }),
})

const idParams = z.object({ id: zObjectId })

/**
 * The template a shortcut points to: it exists, is not archived (old server and mock), allows shortcuts and has no
 * other shortcut (added: the frontend only offered those, backend.md [6]).
 */
const assertShortcutTarget = async (collections: Collections, formTemplateId: ObjectId, shortcutId?: ObjectId) => {
  const template = await collections.formTemplates.findOne(
    { _id: formTemplateId },
    { projection: { isArchived: 1, preventShortcut: 1 } },
  )
  if (!template) throw badRequest('form template does not exist')
  if (template.isArchived) throw badRequest('form template is archived')
  if (template.preventShortcut) throw badRequest('form template does not allow shortcuts')
  const other = await collections.formShortcuts.findOne(
    { formTemplateId, ...(shortcutId && { _id: { $ne: shortcutId } }) },
    { projection: { _id: 1 } },
  )
  if (other) throw badRequest('form template already has a shortcut')
}

/** Shortcuts to templates (navigation): read by every account, written under `formTemplates.manage`. */
export const formShortcutRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const shortcuts = app.collections.formShortcuts
  app.addHook('preValidation', requirePermission({ write: 'formTemplates.manage' }))

  // All of them, as the old server (no filter).
  app.get('/form-shortcuts', { schema: { querystring: z.looseObject({}) } }, async (request) =>
    findPage(shortcuts, {}, pageOptions(request.query), codecs.formShortcuts.fromDb),
  )

  app.post('/form-shortcuts', { schema: { body: shortcutSchema } }, async (request) => {
    const { formTemplateId, labels } = request.body
    await assertShortcutTarget(app.collections, formTemplateId)
    const now = new Date()
    const shortcut: FormShortcutDoc = {
      _id: new ObjectId(),
      formTemplateId,
      labels: { fr: labels.fr, en: labels.en },
      isArchived: false,
      createdOn: now,
      modifiedOn: now,
    }
    await shortcuts.insertOne(shortcut)
    return codecs.formShortcuts.fromDb(shortcut)
  })

  app.delete('/form-shortcuts', async (request, reply) => {
    await shortcuts.deleteMany({ _id: { $in: idsFromBody(request.body) } })
    return reply.status(204).send()
  })

  app.get('/form-shortcuts/:id', { schema: { params: idParams } }, async (request) => {
    const shortcut = await shortcuts.findOne({ _id: request.params.id })
    if (!shortcut) throw notFound()
    return codecs.formShortcuts.fromDb(shortcut)
  })

  app.put('/form-shortcuts/:id', { schema: { params: idParams, body: shortcutSchema } }, async (request) => {
    const { id } = request.params
    const { formTemplateId, labels } = request.body
    const stored = await shortcuts.findOne({ _id: id }, { projection: { formTemplateId: 1 } })
    if (!stored) throw notFound()
    // A new target only: a shortcut stays editable when its template changed since (archived, `preventShortcut`).
    if (!formTemplateId.equals(stored.formTemplateId)) await assertShortcutTarget(app.collections, formTemplateId, id)
    const shortcut = await shortcuts.findOneAndUpdate(
      { _id: id },
      { $set: { formTemplateId, labels: { fr: labels.fr, en: labels.en }, modifiedOn: new Date() } },
      { returnDocument: 'after' },
    )
    if (!shortcut) throw notFound()
    return codecs.formShortcuts.fromDb(shortcut)
  })

  done()
}
