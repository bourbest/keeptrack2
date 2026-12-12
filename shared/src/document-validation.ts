// The old server's validation of values against their template (`getValidationsForField`), with its transform: date
// fields become timestamps. Errors by path, `{ 'values.c5': 'required' }`.

type Values = Record<string, unknown>

/** A node of a template's control tree, as stored (`FormTemplate.fields`). */
export interface StoredNode {
  id: string
  controlType: string
  parentId: string
  /** Missing on a node of the old editor (production has one). */
  order?: number | string
  [key: string]: unknown
}

/** Values or a template that break the rules: answered as a 400, `{ message, errors }`. */
export class ValidationError extends Error {
  constructor(
    message: string,
    readonly errors: Record<string, string>,
  ) {
    super(message)
  }
}

const NON_INPUT_TYPES = new Set(['grid', 'title', 'paragraph', 'file'])

/**
 * The nodes in effect, in their order: the last one of each id. The old app keyed the nodes by id (`keyBy` in its
 * form, lodash `set` in its schema): an earlier node with the same id is shadowed, never rendered nor validated, and the
 * value under the id is the last node's.
 */
export const effectiveNodes = <T extends { id: string }>(fields: readonly T[]): T[] => {
  const lastIndex = new Map(fields.map((node, index) => [node.id, index]))
  return fields.filter((node, index) => lastIndex.get(node.id) === index)
}

const toNumber = (value: unknown) => (value === null || value === undefined || value === '' ? null : Number(value))

export const getPath = (values: Values, path: string): unknown =>
  path.split('.').reduce<unknown>((value, key) => (value as Values | undefined)?.[key], values)

export const setPath = (values: Values, path: string, value: unknown) => {
  const keys = path.split('.')
  const last = keys.pop()!
  let target = values
  for (const key of keys) target = (target[key] ??= {}) as Values
  target[last] = value
}

const isEmpty = (value: unknown) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '')

const parseDay = (value: unknown): Date | null | 'invalid' => {
  if (isEmpty(value)) return null
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? 'invalid' : date
}

const fieldError = (field: StoredNode, value: unknown): string | null => {
  const required = field.required === true
  switch (field.controlType) {
    case 'checkbox':
      return value === undefined || typeof value === 'boolean' ? null : 'isOfTypeBool'
    case 'checkbox-list': {
      if (value !== undefined && !Array.isArray(value)) return 'isOfTypeArray'
      const choiceIds = ((field.choices ?? []) as { id: string }[]).map((c) => String(c.id))
      return (value as unknown[] | undefined)?.every((id) => choiceIds.includes(String(id))) === false ? 'oneOf' : null
    }
    case 'address': {
      const address = (value ?? {}) as Values
      const missing = ['civicNumber', 'streetName', 'city', 'postalCode'].some((key) => isEmpty(address[key]))
      return required && missing ? 'required' : null
    }
    case 'table':
      return value === undefined || (typeof value === 'object' && value !== null) ? null : 'isOfTypeObject'
    case 'date': {
      const day = parseDay(value)
      if (day === 'invalid') return 'isOfTypeDate'
      if (!day) return required ? 'required' : null
      const min = parseDay(field.minValue)
      const max = parseDay(field.maxValue)
      if (min instanceof Date && day < min) return 'isGte'
      if (max instanceof Date && day > max) return 'isLte'
      return null
    }
    default: {
      if (isEmpty(value)) return required ? 'required' : null
      if (typeof value !== 'string') return 'isOfTypeString'
      const maxLength = toNumber(field.maxLength)
      if (maxLength && value.length > maxLength) return 'maxLength'
      const choices = field.choices as { id: string }[] | undefined
      if (choices && !choices.some((c) => String(c.id) === value)) return 'oneOf'
      return null
    }
  }
}

/**
 * Validates `values` against the template's fields and returns them transformed (date fields as UTC timestamps).
 * Throws a `ValidationError` with the errors by path.
 */
export const validateValues = (template: { fields: readonly StoredNode[] }, values: Values, prefix = ''): Values => {
  const errors: Record<string, string> = {}
  const transformed = structuredClone(values)
  for (const field of effectiveNodes(template.fields)) {
    if (NON_INPUT_TYPES.has(field.controlType)) continue
    const value = getPath(values, field.id)
    const error = fieldError(field, value)
    if (error) errors[prefix + field.id] = error
    else if (field.controlType === 'date' && value !== undefined) {
      const day = parseDay(value)
      setPath(transformed, field.id, day instanceof Date ? day.toISOString() : null)
    }
  }
  if (Object.keys(errors).length) throw new ValidationError('Document does not respect Form Schema', errors)
  return transformed
}

const LABELED_TYPES = new Set(['input', 'checkbox', 'textarea', 'rich-text', 'radio-list', 'checkbox-list', 'combobox'])
const CHOICE_TYPES = new Set(['radio-list', 'checkbox-list', 'combobox'])

const nodeErrors = (node: StoredNode): string | null => {
  const labels = node.labels as { fr?: string; en?: string } | undefined
  if ((LABELED_TYPES.has(node.controlType) || node.controlType === 'date') && (!labels?.fr || !labels.en)) {
    return 'labels.required'
  }
  if (CHOICE_TYPES.has(node.controlType)) {
    const stored = (node.choices ?? []) as { id: string; labels?: { fr?: string; en?: string } }[]
    if (stored.length < 2) return 'commonErrors.notEnoughRows'
    if (stored.some((c) => !c.labels?.fr || !c.labels.en)) return 'choices.labels.required'
    const choices = stored.map((c) => ({ id: String(c.id).trim(), fr: c.labels!.fr!.trim(), en: c.labels!.en!.trim() }))
    const unique = (values: string[]) => new Set(values).size === values.length
    if (!unique(choices.map((c) => c.fr))) return 'formTemplates.duplicateFrenchLabel'
    if (!unique(choices.map((c) => c.en))) return 'formTemplates.duplicateEnglishLabel'
    if (!unique(choices.map((c) => c.id))) return 'formTemplates.duplicateValue'
  }
  const between = (value: unknown, min: number, max: number) => {
    const number = toNumber(value)
    return number === null || (Number.isInteger(number) && number >= min && number <= max)
  }
  if (node.controlType === 'grid' && !between(node.columnCount, 1, 4)) return 'columnCount.withinRange'
  if (!between(node.maxLength, 1, 4096)) return 'maxLength.withinRange'
  if (!between(node.minHeight, 100, 1024)) return 'minHeight.withinRange'
  return null
}

/** The old `formSchema`, plus checks the old server skipped (rich text, address, table). */
export const validateTemplate = (template: Values) => {
  const errors: Record<string, string> = {}
  if (isEmpty(template.name)) errors.name = 'required'
  if (!['NO_LINK', 'MANDATORY'].includes(String(template.clientLink))) errors.clientLink = 'oneOf'
  if (!['USE_CREATION_DATE', 'SET_BY_USER'].includes(String(template.documentDate))) errors.documentDate = 'oneOf'
  if (!['NO_DRAFT', 'USE_DRAFT'].includes(String(template.documentStatus))) errors.documentStatus = 'oneOf'
  const dateLabels = template.documentDateLabels as { fr?: string; en?: string } | undefined
  if (!dateLabels?.fr || !dateLabels.en) errors.documentDateLabels = 'required'
  if (!Array.isArray(template.fields)) errors.fields = 'isOfTypeArray'
  else
    for (const node of template.fields as StoredNode[]) {
      const error = nodeErrors(node)
      if (error) errors[`fields.${node.id}`] = error
    }
  if (Object.keys(errors).length) throw new ValidationError('Given entity does not respect Schema', errors)
}
