import { isPageError } from '@src/errors/http-error'
import type { Labels, Passthrough, Unsaved } from '@src/types/common'
import { dateOnlyToIso } from '@src/types/date-only'
import {
  COLUMN_COUNTS,
  CONTROL_TYPES,
  type Choice,
  type ColumnCount,
  type ControlType,
  type FieldLocks,
  type FormField,
  type FormGrid,
  type FormTemplate,
  type TableColumn,
  type TableLine,
} from '@src/types/form-template'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  passthroughOf,
  toItems,
  toNullableDate,
  toNullableDateOnly,
  toNullableNumber,
  withoutReserved,
  type DtoRecord,
  type PageDto,
} from './dto'
import { http } from './http'
import { formShortcutQueryKeys, formTemplateQueryKeys } from './query-keys'

// The old server stores a template's controls as a flat list of nodes: grids under the root `c0`, fields under a grid,
// each with its `parentId` and `order`. The domain model is the two levels this list always has.

interface NodeDto extends DtoRecord {
  id: string
  controlType: string
  parentId?: string
  order?: number | string
}

interface FormTemplateDto extends DtoRecord {
  id?: string
  name: string
  isArchived?: boolean
  isSystem?: boolean
  clientLink: 'NO_LINK' | 'MANDATORY'
  documentDate: 'USE_CREATION_DATE' | 'SET_BY_USER'
  documentStatus: 'NO_DRAFT' | 'USE_DRAFT'
  documentDateLabels: Labels
  preventShortcut?: boolean
  fields: NodeDto[]
  createdOn?: string
  modifiedOn?: string
}

const ROOT_ID = 'c0'

const TEMPLATE_KEYS = [
  'id',
  'name',
  'isArchived',
  'isSystem',
  'clientLink',
  'documentDate',
  'documentStatus',
  'documentDateLabels',
  'preventShortcut',
  'fields',
  'createdOn',
  'modifiedOn',
]
const NODE_KEYS = ['id', 'controlType', 'parentId', 'order', 'isSystem']
const LOCK_KEYS = [
  'lockLabels',
  'lockRequired',
  'lockChoiceValues',
  'lockMaxLength',
  'lockMinValue',
  'lockMaxValue',
] as const
const FIELD_KEYS_BY_TYPE: Record<ControlType, string[]> = {
  input: ['required', 'maxLength'],
  textarea: ['required', 'maxLength', 'minHeight'],
  'rich-text': ['required', 'minHeight'],
  checkbox: [],
  'checkbox-list': ['required', 'choices'],
  'radio-list': ['required', 'choices'],
  combobox: ['required', 'choices'],
  date: ['required', 'minValue', 'maxValue', 'useCurrentDateAsDefaultValue'],
  title: ['headerLevel'],
  paragraph: [],
  address: ['required'],
  table: ['columns', 'lines'],
}

/** Nodes the domain does not model (unknown control type, no grid parent), sent back as they came. */
const UNMODELED_NODES = '#unmodeledNodes'

const byOrder = (a: NodeDto, b: NodeDto) => (toNullableNumber(a.order) ?? 0) - (toNullableNumber(b.order) ?? 0)

const isControlType = (value: string): value is ControlType => (CONTROL_TYPES as readonly string[]).includes(value)

const toLabels = (value: unknown): Labels => {
  const labels = (value ?? {}) as Partial<Labels>
  return { fr: labels.fr ?? '', en: labels.en ?? '' }
}

const toColumnCount = (value: unknown): ColumnCount => {
  const count = toNullableNumber(value)
  return COLUMN_COUNTS.find((allowed) => allowed === count) ?? 1
}

const toChoice = (dto: DtoRecord): Choice => ({
  id: String(dto.id),
  labels: toLabels(dto.labels),
  isArchived: dto.isArchived === true,
  isSystem: dto.isSystem === true,
  passthrough: passthroughOf(dto, ['id', 'labels', 'isArchived', 'isSystem']),
})

const toTableColumn = (dto: DtoRecord): TableColumn => ({
  id: String(dto.id),
  label: typeof dto.label === 'string' ? dto.label : '',
  width: toNullableNumber(dto.width),
  isArchived: dto.isArchived === true,
  passthrough: passthroughOf(dto, ['id', 'label', 'width', 'isArchived']),
})

const toTableLine = (dto: DtoRecord): TableLine => ({
  id: String(dto.id),
  label: typeof dto.label === 'string' ? dto.label : '',
  isArchived: dto.isArchived === true,
  passthrough: passthroughOf(dto, ['id', 'label', 'isArchived']),
})

const records = (value: unknown) => (Array.isArray(value) ? (value as DtoRecord[]) : [])

const toFormField = (dto: NodeDto & { controlType: ControlType }): FormField => {
  const base = {
    id: dto.id,
    labels: toLabels(dto.labels),
    isSystem: dto.isSystem === true,
    ...(Object.fromEntries(LOCK_KEYS.map((key) => [key, dto[key] === true])) as unknown as FieldLocks),
    passthrough: passthroughOf(dto, [...NODE_KEYS, 'labels', ...LOCK_KEYS, ...FIELD_KEYS_BY_TYPE[dto.controlType]]),
  }
  const required = dto.required === true

  switch (dto.controlType) {
    case 'input':
      return { ...base, controlType: dto.controlType, required, maxLength: toNullableNumber(dto.maxLength) }
    case 'textarea':
      return {
        ...base,
        controlType: dto.controlType,
        required,
        maxLength: toNullableNumber(dto.maxLength),
        minHeight: toNullableNumber(dto.minHeight),
      }
    case 'rich-text':
      return { ...base, controlType: dto.controlType, required, minHeight: toNullableNumber(dto.minHeight) }
    case 'checkbox':
    case 'paragraph':
      return { ...base, controlType: dto.controlType }
    case 'checkbox-list':
    case 'radio-list':
    case 'combobox':
      return { ...base, controlType: dto.controlType, required, choices: records(dto.choices).map(toChoice) }
    case 'date':
      return {
        ...base,
        controlType: dto.controlType,
        required,
        minValue: toNullableDateOnly(dto.minValue),
        maxValue: toNullableDateOnly(dto.maxValue),
        useCurrentDateAsDefaultValue: dto.useCurrentDateAsDefaultValue === true,
      }
    case 'title':
      return { ...base, controlType: dto.controlType, headerLevel: toNullableNumber(dto.headerLevel) ?? 1 }
    case 'address':
      return { ...base, controlType: dto.controlType, required }
    case 'table':
      return {
        ...base,
        controlType: dto.controlType,
        columns: records(dto.columns).map(toTableColumn),
        lines: records(dto.lines).map(toTableLine),
      }
  }
}

/** Old flat node list → grids and their fields; `order` is replaced by the position in the arrays. */
export const toFormTemplate = (dto: FormTemplateDto): FormTemplate => {
  const nodes = dto.fields
  const gridNodes = nodes.filter((node) => node.controlType === 'grid' && node.parentId === ROOT_ID).sort(byOrder)
  const gridIds = new Set(gridNodes.map((grid) => grid.id))
  const isModeledField = (node: NodeDto): node is NodeDto & { controlType: ControlType } =>
    isControlType(node.controlType) && node.parentId !== undefined && gridIds.has(node.parentId)

  const grids = gridNodes.map((grid): FormGrid => ({
    id: grid.id,
    columnCount: toColumnCount(grid.columnCount),
    isSystem: grid.isSystem === true,
    fields: nodes
      .filter((node) => node.parentId === grid.id)
      .filter(isModeledField)
      .sort(byOrder)
      .map(toFormField),
    passthrough: passthroughOf(grid, [...NODE_KEYS, 'columnCount']),
  }))
  const unmodeled = nodes.filter((node) => !gridIds.has(node.id) && !isModeledField(node))

  return {
    id: String(dto.id),
    name: dto.name,
    isArchived: dto.isArchived === true,
    isSystem: dto.isSystem === true,
    clientLink: dto.clientLink === 'MANDATORY' ? 'mandatory' : 'none',
    usesDraft: dto.documentStatus === 'USE_DRAFT',
    documentDate: dto.documentDate === 'SET_BY_USER' ? 'entered' : 'creation',
    documentDateLabels: toLabels(dto.documentDateLabels),
    preventShortcut: dto.preventShortcut === true,
    grids,
    createdOn: toNullableDate(dto.createdOn),
    modifiedOn: toNullableDate(dto.modifiedOn),
    passthrough: {
      ...passthroughOf(dto, TEMPLATE_KEYS),
      ...(unmodeled.length ? { [UNMODELED_NODES]: unmodeled } : {}),
    },
  }
}

const fromChoice = ({ passthrough, ...choice }: Choice) => ({ ...passthrough, ...choice })
const fromTableColumn = ({ passthrough, ...column }: TableColumn) => ({ ...passthrough, ...column })
const fromTableLine = ({ passthrough, ...line }: TableLine) => ({ ...passthrough, ...line })

const fromFormField = (field: FormField, parentId: string, order: number): NodeDto => {
  const { passthrough, ...rest } = field
  const node: NodeDto = { ...withoutReserved(passthrough), ...rest, parentId, order }
  switch (field.controlType) {
    case 'checkbox-list':
    case 'radio-list':
    case 'combobox':
      return { ...node, choices: field.choices.map(fromChoice) }
    case 'date':
      return {
        ...node,
        minValue: field.minValue && dateOnlyToIso(field.minValue),
        maxValue: field.maxValue && dateOnlyToIso(field.maxValue),
      }
    case 'table':
      return { ...node, columns: field.columns.map(fromTableColumn), lines: field.lines.map(fromTableLine) }
    default:
      return node
  }
}

const unmodeledNodesOf = (passthrough: Passthrough | undefined) =>
  (passthrough?.[UNMODELED_NODES] as NodeDto[] | undefined) ?? []

/** Grids and fields → the old flat node list, `parentId` and `order` regenerated. */
export const toFormTemplateDto = (template: FormTemplate | Unsaved<FormTemplate>): FormTemplateDto => {
  const { passthrough, grids } = template
  const nodes: NodeDto[] = grids.flatMap((grid, gridOrder) => [
    {
      ...withoutReserved(grid.passthrough),
      id: grid.id,
      controlType: 'grid',
      parentId: ROOT_ID,
      order: gridOrder,
      columnCount: grid.columnCount,
      isSystem: grid.isSystem,
    },
    ...grid.fields.map((field, fieldOrder) => fromFormField(field, grid.id, fieldOrder)),
  ])

  return {
    ...withoutReserved(passthrough),
    // Sent back only when they existed: the client form created by initdb has neither.
    ...('id' in template && {
      id: template.id,
      ...(template.createdOn && { createdOn: template.createdOn.toISOString() }),
      ...(template.modifiedOn && { modifiedOn: template.modifiedOn.toISOString() }),
    }),
    name: template.name,
    isArchived: template.isArchived,
    isSystem: template.isSystem,
    clientLink: template.clientLink === 'mandatory' ? 'MANDATORY' : 'NO_LINK',
    documentDate: template.documentDate === 'entered' ? 'SET_BY_USER' : 'USE_CREATION_DATE',
    documentStatus: template.usesDraft ? 'USE_DRAFT' : 'NO_DRAFT',
    documentDateLabels: template.documentDateLabels,
    preventShortcut: template.preventShortcut,
    fields: [...nodes, ...unmodeledNodesOf(passthrough)],
  }
}

const getFormTemplates = async (includeArchived: boolean, signal: AbortSignal) =>
  toItems(
    await http.get<PageDto<FormTemplateDto>>('/form-templates', { query: { includeArchived }, signal }),
    toFormTemplate,
  )

const saveFormTemplate = async (template: FormTemplate | Unsaved<FormTemplate>) => {
  const dto = toFormTemplateDto(template)
  return toFormTemplate(
    'id' in template
      ? await http.put<FormTemplateDto>(`/form-templates/${template.id}`, dto)
      : await http.post<FormTemplateDto>('/form-templates', dto),
  )
}

/** Every template, system ones included; archived ones only when asked. */
export const useGetFormTemplates = ({ includeArchived = false } = {}) =>
  useQuery({
    queryKey: formTemplateQueryKeys.list({ includeArchived }),
    queryFn: ({ signal }) => getFormTemplates(includeArchived, signal),
  })

export const useGetFormTemplate = (formTemplateId: string | undefined) =>
  useQuery({
    queryKey: formTemplateQueryKeys.item(formTemplateId ?? ''),
    queryFn: async ({ signal }) =>
      toFormTemplate(await http.get<FormTemplateDto>(`/form-templates/${formTemplateId}`, { signal })),
    enabled: !!formTemplateId,
    throwOnError: isPageError,
  })

/** Creates the template without `id`, updates it otherwise. */
export const useSaveFormTemplate = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveFormTemplate,
    meta: { inlineError: true },
    onSuccess: async (template) => {
      queryClient.setQueryData(formTemplateQueryKeys.item(template.id), template)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: formTemplateQueryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: formShortcutQueryKeys.list() }),
      ])
    },
  })
}

const useSetFormTemplatesArchived = (action: 'archive' | 'restore') => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (formTemplateIds: string[]) => http.post<void>(`/form-templates/${action}`, formTemplateIds),
    meta: { success: action === 'archive' ? 'formTemplates.archived' : 'formTemplates.restored' },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: formTemplateQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: formShortcutQueryKeys.list() }),
      ]),
  })
}

export const useArchiveFormTemplates = () => useSetFormTemplatesArchived('archive')

export const useRestoreFormTemplates = () => useSetFormTemplatesArchived('restore')
