import { type StoredNode, validateTemplate } from '@keeptrack/shared/document-validation'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { requirePermission } from '../auth/guards'
import { codecs } from '../db/codecs'
import type { FormTemplateDoc } from '../db/collections'
import { zObjectId } from '../db/convert'
import { badRequest, notFound } from '../errors'
import { archivedFilter, findPage, idsFromBody, pageOptions, startsWith, zBooleanParam } from '../lists'
import { sanitizeHtml } from '../sanitize-html'

// `fullname`: what the frontend sends (the old server accepted only that, on a field templates do not have); `name`
// added.
const SORTS = { fullname: 'name', name: 'name' }

const listQuerySchema = z.looseObject({
  contains: z.string().optional(),
  isArchived: zBooleanParam,
  includeArchived: zBooleanParam,
})

// The types; the rules (labels, choices, ranges…) are `validateTemplate`'s, shared with the mock. Nodes are stored as
// sent, unknown attributes included.
const templateSchema = z.object({
  name: z.string(),
  isArchived: z.boolean().optional(),
  clientLink: z.string(),
  documentDate: z.string(),
  documentStatus: z.string(),
  documentDateLabels: z.object({ fr: z.string(), en: z.string() }),
  preventShortcut: z.boolean().optional(),
  fields: z.array(z.looseObject({ id: z.string(), controlType: z.string() })),
})

type TemplateBody = z.output<typeof templateSchema>

/** A paragraph's label is HTML: sanitized. */
const sanitizedNode = (node: StoredNode): StoredNode => {
  if (node.controlType !== 'paragraph' || typeof node.labels !== 'object' || node.labels === null) return node
  const labels = Object.fromEntries(
    Object.entries(node.labels).map(([lang, label]) => [lang, typeof label === 'string' ? sanitizeHtml(label) : label]),
  )
  return { ...node, labels }
}

/**
 * What a client writes on a template: never `isSystem`, the dates nor `isArchived` (archive / restore). Validated by
 * the old rules first (400 `{ message, errors }` by field or node).
 */
const writableFields = (body: TemplateBody) => {
  validateTemplate(body)
  const { name, clientLink, documentDate, documentStatus, documentDateLabels, preventShortcut, fields } = body
  return {
    name,
    clientLink: clientLink as FormTemplateDoc['clientLink'],
    documentDate: documentDate as FormTemplateDoc['documentDate'],
    documentStatus: documentStatus as FormTemplateDoc['documentStatus'],
    documentDateLabels,
    ...(preventShortcut !== undefined && { preventShortcut }),
    fields: (fields as StoredNode[]).map(sanitizedNode),
  }
}

const idParams = z.object({ id: zObjectId })

/** Form templates: read by every account, written under `formTemplates.manage`. */
export const formTemplateRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const templates = app.collections.formTemplates
  app.addHook('preValidation', requirePermission({ write: 'formTemplates.manage' }))

  app.get('/form-templates', { schema: { querystring: listQuerySchema } }, async (request) => {
    const { contains, isArchived, includeArchived } = request.query
    const filter = { ...archivedFilter({ isArchived, includeArchived }), ...startsWith('name', contains) }
    return findPage(templates, filter, pageOptions(request.query, SORTS), codecs.formTemplates.fromDb)
  })

  app.post('/form-templates', { schema: { body: templateSchema } }, async (request) => {
    const now = new Date()
    const template: FormTemplateDoc = {
      _id: new ObjectId(),
      ...writableFields(request.body),
      isArchived: request.body.isArchived === true,
      isSystem: false,
      createdOn: now,
      modifiedOn: now,
    }
    await templates.insertOne(template)
    return codecs.formTemplates.fromDb(template)
  })

  app.post('/form-templates/archive', async (request, reply) => {
    const ids = idsFromBody(request.body)
    if (await templates.findOne({ _id: { $in: ids }, isSystem: true }, { projection: { _id: 1 } })) {
      throw badRequest('A system form cannot be archived')
    }
    await templates.updateMany({ _id: { $in: ids } }, { $set: { isArchived: true } })
    return reply.status(204).send()
  })

  app.post('/form-templates/restore', async (request, reply) => {
    await templates.updateMany({ _id: { $in: idsFromBody(request.body) } }, { $set: { isArchived: false } })
    return reply.status(204).send()
  })

  app.get('/form-templates/:id', { schema: { params: idParams } }, async (request) => {
    const template = await templates.findOne({ _id: request.params.id })
    if (!template) throw notFound()
    return codecs.formTemplates.fromDb(template)
  })

  app.put('/form-templates/:id', { schema: { params: idParams, body: templateSchema } }, async (request) => {
    const template = await templates.findOneAndUpdate(
      { _id: request.params.id },
      { $set: { ...writableFields(request.body), modifiedOn: new Date() } },
      { returnDocument: 'after' },
    )
    if (!template) throw notFound()
    return codecs.formTemplates.fromDb(template)
  })

  done()
}
