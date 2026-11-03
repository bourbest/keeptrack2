import { getPath, validateTemplate, type StoredNode } from '@keeptrack/shared/document-validation'
import { ROLES } from '@keeptrack/shared/roles'
import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { HttpResponse } from 'msw'
import { newId, nowIso } from '../db'
import { findOr404 } from '../effects'
import {
  asRecord,
  badRequest,
  booleanParam,
  fileResponse,
  idsFromBody,
  mockApi,
  noContent,
  normalize,
  paginate,
  requireRole,
  toCsv,
} from '../kit'
import type { MockDatabase, StoredFormShortcut, StoredFormTemplate } from '../schema'

type IdParams = Record<'id', string>

const REPORTED_TYPES = new Set([
  'date',
  'checkbox',
  'checkbox-list',
  'radio-list',
  'combobox',
  'input',
  'textarea',
  'rich-text',
  'address',
])

const setArchived = (db: MockDatabase, ids: string[], isArchived: boolean) => {
  for (const template of db.formTemplates) if (ids.includes(template.id)) template.isArchived = isArchived
}

const ensureTemplateUsable = (db: MockDatabase, formTemplateId: unknown) => {
  const template = db.formTemplates.find((t) => t.id === formTemplateId)
  if (!template) throw badRequest('form template does not exist')
  if (template.isArchived) throw badRequest('form template is archived')
}

const shortcutFromBody = (body: unknown) => {
  const { formTemplateId, labels } = asRecord(body) as Partial<StoredFormShortcut>
  if (!formTemplateId || !labels?.fr || !labels.en) throw badRequest('Given entity does not respect Schema')
  return asRecord(body) as Partial<StoredFormShortcut>
}

// Report cells, French labels, like the old Excel report.
const choiceLabel = (field: StoredNode, id: unknown) =>
  (field.choices as { id: string; labels: { fr: string } }[]).find((choice) => choice.id === id)?.labels.fr ?? ''

const reportCells = (field: StoredNode, value: unknown): unknown[] => {
  switch (field.controlType) {
    case 'checkbox-list':
      return (field.choices as { id: string; isArchived?: boolean }[])
        .filter((choice) => !choice.isArchived)
        .map((choice) => ((value as string[] | undefined)?.includes(choice.id) ? 1 : ''))
    case 'address': {
      const address = (value ?? {}) as Record<string, unknown>
      return ['civicNumber', 'streetName', 'app', 'city', 'postalCode'].map((key) => address[key])
    }
    case 'radio-list':
    case 'combobox':
      return [choiceLabel(field, value)]
    case 'date':
      return [typeof value === 'string' ? value.slice(0, 10) : '']
    case 'checkbox':
      return [value ? 1 : '']
    default:
      return [value]
  }
}

const reportHeaders = (field: StoredNode, label: string): string[] => {
  switch (field.controlType) {
    case 'checkbox-list':
      return (field.choices as { labels: { fr: string }; isArchived?: boolean }[])
        .filter((choice) => !choice.isArchived)
        .map((choice) => `${label} - ${choice.labels.fr}`)
    case 'address':
      return ['#', 'rue', 'app', 'ville', 'code postal'].map((part) => `${label} - ${part}`)
    default:
      return [label]
  }
}

const reportedFields = (template: StoredFormTemplate) =>
  template.fields.filter((field) => REPORTED_TYPES.has(field.controlType))

export const formTemplateHandlers = [
  mockApi.get('/form-templates', ({ db, query }) => {
    const includeArchived = booleanParam(query, 'includeArchived') === true
    const isArchived = booleanParam(query, 'isArchived') === true
    const search = normalize(query.get('contains') ?? '')
    const templates = db.formTemplates.filter(
      (template) =>
        (includeArchived || template.isArchived === isArchived) && normalize(template.name).startsWith(search),
    )
    return paginate(templates, query, { fullname: (template) => template.name })
  }),

  mockApi.post(
    '/form-templates',
    ({ db, user, body }) => {
      requireRole(user, ROLES.forms)
      const template = asRecord(body)
      validateTemplate(template)
      const now = nowIso()
      const created = {
        ...template,
        id: newId(),
        isSystem: false,
        createdOn: now,
        modifiedOn: now,
      } as StoredFormTemplate
      db.formTemplates.push(created)
      return HttpResponse.json(created)
    },
    { writes: true },
  ),

  mockApi.post(
    '/form-templates/archive',
    ({ db, user, body }) => {
      requireRole(user, ROLES.forms)
      const ids = idsFromBody(body)
      if (db.formTemplates.some((template) => ids.includes(template.id) && template.isSystem)) {
        throw badRequest('A system form cannot be archived')
      }
      setArchived(db, ids, true)
      return noContent()
    },
    { writes: true },
  ),

  mockApi.post(
    '/form-templates/restore',
    ({ db, user, body }) => {
      requireRole(user, ROLES.forms)
      setArchived(db, idsFromBody(body), false)
      return noContent()
    },
    { writes: true },
  ),

  mockApi.get<IdParams>('/form-templates/:id', ({ db, params }) =>
    HttpResponse.json(findOr404(db.formTemplates, params.id)),
  ),

  // `replaceOne`: the body is the whole template.
  mockApi.put<IdParams>(
    '/form-templates/:id',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.forms)
      const stored = findOr404(db.formTemplates, params.id)
      const template = asRecord(body)
      validateTemplate(template)
      const updated = {
        ...template,
        id: stored.id,
        isSystem: stored.isSystem,
        createdOn: stored.createdOn,
        modifiedOn: nowIso(),
      } as StoredFormTemplate
      db.formTemplates[db.formTemplates.indexOf(stored)] = updated
      return HttpResponse.json(updated)
    },
    { writes: true },
  ),

  mockApi.get('/form-shortcuts', ({ db, query }) => paginate(db.formShortcuts, query)),

  mockApi.post(
    '/form-shortcuts',
    ({ db, user, body }) => {
      requireRole(user, ROLES.forms)
      const shortcut = shortcutFromBody(body)
      ensureTemplateUsable(db, shortcut.formTemplateId)
      const now = nowIso()
      const created = { ...shortcut, id: newId(), isArchived: false, createdOn: now, modifiedOn: now }
      db.formShortcuts.push(created as StoredFormShortcut)
      return HttpResponse.json(created)
    },
    { writes: true },
  ),

  mockApi.get<IdParams>('/form-shortcuts/:id', ({ db, params }) =>
    HttpResponse.json(findOr404(db.formShortcuts, params.id)),
  ),

  mockApi.put<IdParams>(
    '/form-shortcuts/:id',
    ({ db, user, params, body }) => {
      requireRole(user, ROLES.forms)
      const stored = findOr404(db.formShortcuts, params.id)
      const shortcut = shortcutFromBody(body)
      if (shortcut.formTemplateId !== stored.formTemplateId) ensureTemplateUsable(db, shortcut.formTemplateId)
      const updated = { ...shortcut, id: stored.id, createdOn: stored.createdOn, modifiedOn: nowIso() }
      db.formShortcuts[db.formShortcuts.indexOf(stored)] = updated as StoredFormShortcut
      return HttpResponse.json(updated)
    },
    { writes: true },
  ),

  mockApi.delete(
    '/form-shortcuts',
    ({ db, user, body }) => {
      requireRole(user, ROLES.forms)
      const ids = idsFromBody(body)
      db.formShortcuts = db.formShortcuts.filter((shortcut) => !ids.includes(shortcut.id))
      return noContent()
    },
    { writes: true },
  ),

  // A CSV instead of the old Excel file: its formatting is server logic.
  mockApi.get('/reports/generate', ({ db, user, query }) => {
    requireRole(user, ROLES.reports)
    const template = db.formTemplates.find((t) => t.id === query.get('formTemplateId'))
    const fromDate = query.get('fromDate')
    const toDate = query.get('toDate')
    if (!template || !fromDate || !toDate) throw badRequest('Invalid filters parameters')
    if (toDate < fromDate) throw badRequest('Invalid filters parameters', { toDate: 'isGteToField' })
    const excludeIncomplete = booleanParam(query, 'excludeIncompleteDocuments') === true

    const withClient = template.clientLink === 'MANDATORY'
    const clientFields = withClient ? reportedFields(findOr404(db.formTemplates, CLIENT_FORM_ID)) : []
    const fields = reportedFields(template)
    const documents = db.documents.filter(
      (document) =>
        document.formId === template.id &&
        !document.isArchived &&
        document.documentDate >= new Date(fromDate).toISOString() &&
        document.documentDate <= new Date(toDate).toISOString() &&
        (!excludeIncomplete || document.status === 'COMPLETE') &&
        !(document.clientId && user.blockedClientIds.has(document.clientId)),
    )
    const label = (field: StoredNode) => (field.labels as { fr: string }).fr
    const rows = [
      [
        ...(withClient ? ['Id participant', ...clientFields.flatMap((f) => reportHeaders(f, label(f)))] : []),
        'Id document',
        'Date du document',
        ...fields.flatMap((field) => reportHeaders(field, label(field))),
      ],
      ...documents.map((document) => {
        const client = db.clients.find((c) => c.id === document.clientId)
        return [
          ...(withClient
            ? [client?.id, ...clientFields.flatMap((f) => reportCells(f, client && getPath(client, f.id)))]
            : []),
          document.id,
          document.documentDate.slice(0, 10),
          ...fields.flatMap((field) => reportCells(field, getPath(document.values, field.id))),
        ]
      }),
    ]
    return fileResponse(toCsv(rows), `${template.name}.csv`, 'text/csv')
  }),
]
