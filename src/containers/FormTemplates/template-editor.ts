import type { Labels, Unsaved } from '@src/types/common'
import type {
  Choice,
  ControlType,
  FieldLocks,
  FormField,
  FormGrid,
  FormTemplate,
  TableColumn,
  TableLine,
} from '@src/types/form-template'

// The editor's structure operations, pure: the page applies their result with `setValue('grids', …)`.

const NO_LOCKS: FieldLocks = {
  lockLabels: false,
  lockRequired: false,
  lockChoiceValues: false,
  lockMaxLength: false,
  lockMinValue: false,
  lockMaxValue: false,
}

const NEW_FIELD_LABELS: Labels = { fr: 'Nouveau champ', en: 'New field' }
const DEFAULT_MIN_HEIGHT = 200

const ID_LENGTH = 8

const randomId = () =>
  'c' + Array.from(crypto.getRandomValues(new Uint8Array(ID_LENGTH)), (byte) => (byte % 36).toString(36)).join('')

const nodeIds = (grids: readonly FormGrid[]) =>
  new Set(grids.flatMap((grid) => [grid.id, ...grid.fields.map((field) => field.id)]))

/**
 * A new grid or field id: `c` + 8 random base36 characters, unique in the template. Never `c<max + 1>`: a deleted
 * field's id would come back, and the old documents' values with it.
 */
export const newNodeId = (grids: readonly FormGrid[]) => {
  const taken = nodeIds(grids)
  let id = randomId()
  while (taken.has(id)) id = randomId()
  return id
}

/** The number at the end of an id (`c12` → 12, `L3` → 3, `7` → 7); 0 when there is none. */
const trailingNumber = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? 0)

const nextId = (prefix: string, ids: string[]) => {
  const taken = new Set(ids)
  let next = Math.max(0, ...ids.map(trailingNumber)) + 1
  while (taken.has(`${prefix}${next}`)) next++
  return `${prefix}${next}`
}

/** The old app's scheme: max + 1, numeric. Choices are never deleted, so an id never comes back. */
export const nextChoiceId = (choices: readonly Choice[]) =>
  nextId(
    '',
    choices.map((choice) => choice.id),
  )

export const nextColumnId = (columns: readonly TableColumn[]) =>
  nextId(
    'c',
    columns.map((column) => column.id),
  )

export const nextLineId = (lines: readonly TableLine[]) =>
  nextId(
    'L',
    lines.map((line) => line.id),
  )

/** The old app's labels, numbered: two new choices do not start as duplicates. */
export const newChoice = (choices: readonly Choice[]): Choice => {
  const id = nextChoiceId(choices)
  return { id, labels: { fr: `nouveau choix ${id}`, en: `new choice ${id}` }, isArchived: false, isSystem: false }
}

export const newColumn = (columns: readonly TableColumn[]): TableColumn => ({
  id: nextColumnId(columns),
  label: 'nouvelle',
  width: null,
  isArchived: false,
})

export const newLine = (lines: readonly TableLine[]): TableLine => ({
  id: nextLineId(lines),
  label: 'Nouveau',
  isArchived: false,
})

const defaultChoices = (): Choice[] =>
  [
    { fr: 'Pommes', en: 'Apples' },
    { fr: 'Bananes', en: 'Bananas' },
    { fr: 'Oranges', en: 'Oranges' },
  ].map((labels, index) => ({ id: String(index + 1), labels, isArchived: false, isSystem: false }))

/** A field as the old app created it from the palette; its id is unique in `grids`. */
export const newField = (controlType: ControlType, grids: readonly FormGrid[]): FormField => {
  const base = { ...NO_LOCKS, id: newNodeId(grids), labels: { ...NEW_FIELD_LABELS }, isSystem: false }
  switch (controlType) {
    case 'input':
      return { ...base, controlType, required: false, maxLength: null }
    case 'textarea':
      return { ...base, controlType, required: false, maxLength: null, minHeight: DEFAULT_MIN_HEIGHT }
    case 'rich-text':
      return { ...base, controlType, required: false, minHeight: DEFAULT_MIN_HEIGHT }
    case 'checkbox':
    case 'paragraph':
      return { ...base, controlType }
    case 'checkbox-list':
    case 'radio-list':
    case 'combobox':
      return { ...base, controlType, required: false, choices: defaultChoices() }
    case 'date':
      return {
        ...base,
        controlType,
        required: false,
        minValue: null,
        maxValue: null,
        useCurrentDateAsDefaultValue: false,
      }
    case 'title':
      return { ...base, controlType, headerLevel: 1 }
    case 'address':
      return { ...base, controlType, required: false }
    case 'table':
      return {
        ...base,
        controlType,
        labels: { fr: '', en: '' },
        columns: [
          { id: 'c1', label: 'titre colonne 1', width: 100, isArchived: false },
          { id: 'c2', label: 'titre colonne 2', width: 100, isArchived: false },
        ],
        lines: [
          { id: 'L1', label: 'ligne 1', isArchived: false },
          { id: 'L2', label: 'ligne 2', isArchived: false },
        ],
      }
  }
}

/** An empty one-column section, its id unique in `grids`. */
export const newGrid = (grids: readonly FormGrid[]): FormGrid => ({
  id: newNodeId(grids),
  columnCount: 1,
  isSystem: false,
  fields: [],
})

/** The old app's new template: linked to a client, no draft, a date entered by the user, one section. */
export const newTemplate = (name: string): Unsaved<FormTemplate> => ({
  name,
  isArchived: false,
  isSystem: false,
  clientLink: 'mandatory',
  usesDraft: false,
  documentDate: 'entered',
  documentDateLabels: { fr: 'Date de création', en: 'Create date' },
  preventShortcut: false,
  grids: [newGrid([])],
})

export const canMoveField = (field: FormField) => !field.isSystem

export const canRemoveField = (field: FormField) => !field.isSystem

/** A section holding a system field stays, with its content. */
export const canRemoveGrid = (grid: FormGrid) => !grid.isSystem && !grid.fields.some((field) => field.isSystem)

const clampIndex = (index: number, length: number) => Math.max(0, Math.min(index, length))

const updateGrid = (grids: readonly FormGrid[], gridId: string, update: (grid: FormGrid) => FormGrid) =>
  grids.map((grid) => (grid.id === gridId ? update(grid) : grid))

/** Inserts `field` in the section at `index` (clamped). */
export const insertField = (grids: readonly FormGrid[], field: FormField, gridId: string, index: number) =>
  updateGrid(grids, gridId, (grid) => {
    const fields = [...grid.fields]
    fields.splice(clampIndex(index, fields.length), 0, field)
    return { ...grid, fields }
  })

export const removeField = (grids: readonly FormGrid[], fieldId: string): FormGrid[] =>
  grids.map((grid) =>
    grid.fields.some((field) => field.id === fieldId)
      ? { ...grid, fields: grid.fields.filter((field) => field.id !== fieldId) }
      : grid,
  )

const findField = (grids: readonly FormGrid[], fieldId: string) =>
  grids.flatMap((grid) => grid.fields).find((field) => field.id === fieldId)

/**
 * Moves a field to `index` of a section, its own or another; `index` counts the target's fields once the moved one is
 * out. A system field does not move.
 */
export const moveField = (grids: readonly FormGrid[], fieldId: string, gridId: string, index: number): FormGrid[] => {
  const field = findField(grids, fieldId)
  if (!field || !canMoveField(field) || !grids.some((grid) => grid.id === gridId)) return [...grids]
  return insertField(removeField(grids, fieldId), field, gridId, index)
}

export const addGrid = (grids: readonly FormGrid[]): FormGrid[] => [...grids, newGrid(grids)]

/** Removes a section and its fields, unless it holds a system field. */
export const removeGrid = (grids: readonly FormGrid[], gridId: string): FormGrid[] => {
  const grid = grids.find((item) => item.id === gridId)
  return grid && canRemoveGrid(grid) ? grids.filter((item) => item !== grid) : [...grids]
}

/** Moves a section to `index` (clamped), counted once it is out. */
export const moveGrid = (grids: readonly FormGrid[], gridId: string, index: number): FormGrid[] => {
  const grid = grids.find((item) => item.id === gridId)
  if (!grid) return [...grids]
  const rest = grids.filter((item) => item !== grid)
  rest.splice(clampIndex(index, rest.length), 0, grid)
  return rest
}

export type NodeLocation =
  | { kind: 'grid'; grid: FormGrid; gridIndex: number; path: `grids.${number}` }
  | {
      kind: 'field'
      field: FormField
      grid: FormGrid
      gridIndex: number
      fieldIndex: number
      path: `grids.${number}.fields.${number}`
    }

/** Where a section or a field is, with its react-hook-form path. */
export const findNode = (grids: readonly FormGrid[], id: string): NodeLocation | undefined => {
  for (const [gridIndex, grid] of grids.entries()) {
    if (grid.id === id) return { kind: 'grid', grid, gridIndex, path: `grids.${gridIndex}` }
    const fieldIndex = grid.fields.findIndex((field) => field.id === id)
    if (fieldIndex >= 0) {
      return {
        kind: 'field',
        field: grid.fields[fieldIndex],
        grid,
        gridIndex,
        fieldIndex,
        path: `grids.${gridIndex}.fields.${fieldIndex}`,
      }
    }
  }
  return undefined
}

/** Side of the drop target the dragged item was dropped on. */
export type DropEdge = 'top' | 'bottom' | 'left' | 'right'

/**
 * Index in `grid` where a dropped field goes, once `draggedFieldId` (a field being moved, absent for a palette copy) is
 * out: before or after `targetFieldId` depending on the edge, at the end without a target field (the section's body).
 */
export const getDropIndex = (
  grid: FormGrid,
  draggedFieldId: string | undefined,
  targetFieldId: string | undefined,
  edge: DropEdge | null,
) => {
  const fields = grid.fields.filter((field) => field.id !== draggedFieldId)
  if (targetFieldId === undefined) return fields.length
  const targetIndex = fields.findIndex((field) => field.id === targetFieldId)
  if (targetIndex < 0) return fields.length
  return edge === 'bottom' || edge === 'right' ? targetIndex + 1 : targetIndex
}

/** The id to select after removing `id`: the next field of its section, else the previous one, else the section. */
export const selectionAfterRemoval = (grids: readonly FormGrid[], id: string): string | undefined => {
  const location = findNode(grids, id)
  if (location?.kind !== 'field') return undefined
  const { grid, fieldIndex } = location
  return (grid.fields[fieldIndex + 1] ?? grid.fields[fieldIndex - 1] ?? grid).id
}

/** What is being dragged: a palette tile (copied), a field or a section (moved). */
export type DragSource =
  | { kind: 'palette'; controlType: ControlType }
  | { kind: 'field'; fieldId: string }
  | { kind: 'section'; gridId: string }

/** Where it is dropped: on a field (before or after it), or on a section (its end, or before or after it). */
export type DropTarget = { kind: 'field'; fieldId: string; gridId: string } | { kind: 'section'; gridId: string }

/**
 * The grids once `source` is dropped on `target`, and the node to select (the new or moved field); `undefined` when the
 * drop changes nothing allowed (a section on a field, a system field, a node on itself).
 */
export const applyDrop = (
  grids: readonly FormGrid[],
  source: DragSource,
  target: DropTarget,
  edge: DropEdge | null,
): { grids: FormGrid[]; selectedId: string } | undefined => {
  if (source.kind === 'section') {
    if (target.kind !== 'section' || target.gridId === source.gridId) return undefined
    const rest = grids.filter((grid) => grid.id !== source.gridId)
    const targetIndex = rest.findIndex((grid) => grid.id === target.gridId)
    if (targetIndex < 0) return undefined
    return {
      grids: moveGrid(grids, source.gridId, edge === 'bottom' ? targetIndex + 1 : targetIndex),
      selectedId: source.gridId,
    }
  }

  const grid = grids.find((item) => item.id === target.gridId)
  if (!grid) return undefined
  const targetFieldId = target.kind === 'field' ? target.fieldId : undefined
  if (source.kind === 'palette') {
    const field = newField(source.controlType, grids)
    const index = getDropIndex(grid, undefined, targetFieldId, edge)
    return { grids: insertField(grids, field, grid.id, index), selectedId: field.id }
  }

  const field = findField(grids, source.fieldId)
  if (!field || !canMoveField(field) || targetFieldId === source.fieldId) return undefined
  const index = getDropIndex(grid, source.fieldId, targetFieldId, edge)
  return { grids: moveField(grids, source.fieldId, grid.id, index), selectedId: field.id }
}
