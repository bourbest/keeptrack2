import type { StoredNode } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import type { Filter, ObjectId } from 'mongodb'
import { z } from 'zod'
import { currentUser, notBlocked, requirePermission } from '../auth/guards'
import { clientForm } from '../clients/client-type'
import type { ClientDocumentDoc, ClientFileDoc } from '../db/collections'
import { zObjectId } from '../db/convert'
import { badRequest, HttpError } from '../errors'
import { zBooleanParam } from '../lists'
import { clientColumns, documentColumns, idText, nodesWithArchivedChoices, type PresentChoices } from './columns'
import { sendWorkbook, sheetName } from './workbook'

/** Headers and choice labels (added, optional): French by default, as the old report always wrote. */
const zLang = z
  .enum(['fr', 'en'])
  .optional()
  .transform((lang) => lang ?? 'fr')

/** A date as the old `parseFilters` read it (`new Date(value)`): an ISO string from the frontend. */
const zDateParam = z
  .string()
  .refine((value) => !Number.isNaN(new Date(value).getTime()), 'date')
  .transform((value) => new Date(value))

const reportQuerySchema = z.looseObject({
  formTemplateId: zObjectId,
  fromDate: zDateParam,
  toDate: zDateParam,
  excludeIncompleteDocuments: zBooleanParam,
  lang: zLang,
})

const clientListQuerySchema = z.looseObject({ lang: zLang })

const INVALID_PARAMETERS = 'Invalid filters parameters'

/** By node id, the choice ids a field holds in the reported values (`distinct` of its path). */
const presentChoices = async (
  nodes: readonly StoredNode[],
  distinct: (path: string) => Promise<unknown[]>,
): Promise<PresentChoices> =>
  new Map(
    await Promise.all(
      nodes.map(
        async (node) => [node.id, new Set((await distinct(node.id)).map(idText).filter((id) => id !== null))] as const,
      ),
    ),
  )

/** A stored document with its client file (`$lookup`), for a template tied to one. */
interface ReportRow extends ClientDocumentDoc {
  client: ClientFileDoc[]
}

/**
 * Excel files (`exceljs`, streamed from a Mongo cursor): a template's documents dated in a period
 * (`reports.generate`), and the active client files (`clientFiles.readContent`). Same content as the old
 * `ReportController` (columns, headers, order, values by control, sheet and file names), but for the corrections of
 * backend.md: the language (`lang`), rich text as plain text, archived choices present in the values, the documents'
 * ids, blocked client files left out, parameter errors with a code, a cursor error that interrupts the file.
 */
export const reportRoutes = (scope: FastifyInstance, _options: unknown, done: () => void) => {
  const app = scope.withTypeProvider<ZodTypeProvider>()
  const { collections } = app
  const { clientDocuments, clientFiles, formTemplates } = collections

  app.get(
    '/reports/generate',
    { preValidation: requirePermission('reports.generate'), schema: { querystring: reportQuerySchema } },
    async (request, reply) => {
      const user = currentUser(request)
      const { formTemplateId, fromDate, toDate, excludeIncompleteDocuments, lang } = request.query
      // Both bounds included, as the old server (the frontend sends the end of the last day).
      if (toDate < fromDate) {
        throw badRequest(INVALID_PARAMETERS, { code: 'toDateBeforeFromDate', errors: { toDate: 'isGteToField' } })
      }
      // Its "documents" are the client files: the report was always empty.
      if (formTemplateId.toHexString() === CLIENT_FORM_ID) {
        throw badRequest('The client form has no documents to report', { code: 'clientFormNotReportable' })
      }
      const template = await formTemplates.findOne({ _id: formTemplateId })
      if (!template) throw new HttpError(404, 'form template not found', { code: 'formTemplateNotFound' })
      const withClient = template.clientLink === 'MANDATORY'
      const clientFields = withClient ? (await clientForm(collections)).fields : undefined

      const match: Filter<ClientDocumentDoc> = {
        formId: formTemplateId,
        isArchived: false,
        documentDate: { $gte: fromDate, $lte: toDate },
        ...(excludeIncompleteDocuments && { status: 'COMPLETE' }),
        ...notBlocked(user),
      }
      // The reported documents' client files, read once if a client field needs them.
      let reportedClientIds: Promise<ObjectId[]> | undefined
      // A legacy string or empty `clientId` matches no client file (their `_id` is an ObjectId).
      const clientIds = () => (reportedClientIds ??= clientDocuments.distinct('clientId', match) as Promise<ObjectId[]>)
      const [present, clientPresent] = await Promise.all([
        presentChoices(nodesWithArchivedChoices(template.fields), (path) =>
          clientDocuments.distinct(`values.${path}`, match),
        ),
        clientFields
          ? presentChoices(nodesWithArchivedChoices(clientFields), async (path) =>
              clientFiles.distinct(path, { _id: { $in: await clientIds() } }),
            )
          : new Map<string, ReadonlySet<string>>(),
      ])

      const rows = clientDocuments.aggregate<ReportRow>([
        { $match: match },
        // A `MANDATORY` template's `clientId` is an ObjectId (`codecs.clientDocuments`).
        ...(withClient
          ? [
              {
                $lookup: {
                  from: clientFiles.collectionName,
                  localField: 'clientId',
                  foreignField: '_id',
                  as: 'client',
                },
              },
            ]
          : []),
      ])
      return sendWorkbook(reply, {
        filename: `${template.name}.xlsx`,
        sheetName: sheetName(template.name, lang === 'fr' ? 'rapport' : 'report'),
        columns: [
          ...(clientFields
            ? clientColumns(clientFields, (row: ReportRow) => row.client[0] ?? null, { lang, present: clientPresent })
            : []),
          ...documentColumns(template.fields, (row: ReportRow) => row, { lang, present }),
        ],
        rows,
      })
    },
  )

  // The search (`contains`) is ignored, as before (backend.md [4], postponed).
  app.get(
    '/reports/client-list',
    { preValidation: requirePermission('clientFiles.readContent'), schema: { querystring: clientListQuerySchema } },
    async (request, reply) => {
      const user = currentUser(request)
      const { lang } = request.query
      const { fields } = await clientForm(collections)
      const filter: Filter<ClientFileDoc> = { isArchived: false, ...notBlocked(user, '_id') }
      const present = await presentChoices(nodesWithArchivedChoices(fields), (path) =>
        clientFiles.distinct(path, filter),
      )
      return sendWorkbook(reply, {
        filename: 'participants.xlsx',
        sheetName: 'participants',
        columns: clientColumns(fields, (client: ClientFileDoc) => client, { lang, present }),
        rows: clientFiles.find(filter),
      })
    },
  )

  done()
}
