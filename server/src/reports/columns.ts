import { effectiveNodes, getPath, type StoredNode } from '@keeptrack/shared/document-validation'
import { ObjectId } from 'mongodb'
import { htmlToText } from './plain-text'

// The old Excel report's columns (`api/controllers/ReportController.js`): the reported controls of a template, in the
// order of its `fields`, one column each but a `checkbox-list` (one per choice) and an `address` (five).

type Lang = 'fr' | 'en'

/** A spreadsheet column: its header and the cell of a row (`null`: an empty cell). */
export interface Column<Row> {
  header: string
  value: (row: Row) => Cell
}

export type Cell = string | number | boolean | Date | null

type Labels = Partial<Record<Lang, unknown>> | undefined

interface Choice {
  id: unknown
  labels?: Labels
  isArchived?: boolean
}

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

const ADDRESS_PARTS = ['civicNumber', 'streetName', 'app', 'city', 'postalCode'] as const

const TEXTS = {
  fr: {
    participantId: 'Id participant',
    documentId: 'Id document',
    acceptPublipostageModifiedOn: 'Accepte publi. modifié le',
    address: { civicNumber: '#', streetName: 'rue', app: 'app', city: 'ville', postalCode: 'code postal' },
  },
  en: {
    participantId: 'Participant id',
    documentId: 'Document id',
    acceptPublipostageModifiedOn: 'Accept publi. modified on',
    address: { civicNumber: '#', streetName: 'street', app: 'apt', city: 'city', postalCode: 'postal code' },
  },
} satisfies Record<Lang, unknown>

/** Excel's limit for a cell's text: a longer one makes the file need a repair. */
export const MAX_CELL_LENGTH = 32_767

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''

/** A label in `lang`, else in the other language (the old report wrote `undefined`). */
const labelOf = (labels: Labels, lang: Lang, fallback: string) => {
  const other = lang === 'fr' ? 'en' : 'fr'
  const label = [labels?.[lang], labels?.[other]].find(isText)
  return label ?? fallback
}

const choicesOf = (node: StoredNode) => (Array.isArray(node.choices) ? (node.choices as Choice[]) : [])

/** A choice id, stored as a string or a number. */
export const idText = (id: unknown) => (typeof id === 'string' || typeof id === 'number' ? String(id) : null)

const sameId = (a: unknown, b: unknown) => idText(a) !== null && idText(a) === idText(b)

/** A stored value as a cell: ids as hex, an invalid date or number empty, anything else as text. */
export const toCell = (value: unknown): Cell => {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value.slice(0, MAX_CELL_LENGTH)
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'boolean') return value
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (value instanceof ObjectId) return value.toHexString()
  return toCell(JSON.stringify(value))
}

/**
 * A template's reported controls (the old `REPORTABLE_CONTROL_TYPES`), in the order of its `fields`; a repeated id by
 * its last node, which holds the value (the old report gave each node a column).
 */
const reportedNodes = (fields: readonly StoredNode[]) =>
  effectiveNodes(fields).filter((node) => REPORTED_TYPES.has(node.controlType))

/** The reported `checkbox-list` nodes with an archived choice: their columns depend on the values present. */
export const nodesWithArchivedChoices = (fields: readonly StoredNode[]) =>
  reportedNodes(fields).filter(
    (node) => node.controlType === 'checkbox-list' && choicesOf(node).some((choice) => choice.isArchived),
  )

/** By node id, the choice ids present in the reported values (archived choices with a column). */
export type PresentChoices = ReadonlyMap<string, ReadonlySet<string>>

/**
 * The columns of one node, its value read from `source(row)` at the node's id (a dotted id is a path). A
 * `checkbox-list` has a column per active choice, and per archived choice present in the reported values (`present`;
 * the old report dropped them, backend.md [3]): `1` when checked. An `address`, five parts. A choice (`combobox`,
 * `radio-list`), its label (a one-element array read as its element). A rich text, its plain text. Anything else, the stored value (a `date` a `Date`).
 */
const nodeColumns = <Row>(
  node: StoredNode,
  lang: Lang,
  source: (row: Row) => unknown,
  present: PresentChoices,
): Column<Row>[] => {
  const label = labelOf(node.labels as Labels, lang, node.id)
  const read = (row: Row) => {
    return getPath(source(row) as Record<string, unknown>, node.id)
  }
  switch (node.controlType) {
    case 'checkbox-list':
      return choicesOf(node)
        .filter(
          (choice) =>
            !choice.isArchived ||
            present
              .get(node.id)
              ?.values()
              .some((id) => sameId(id, choice.id)),
        )
        .map((choice) => ({
          header: `${label} - ${labelOf(choice.labels, lang, '')}`,
          value: (row) => {
            const value = read(row)
            return Array.isArray(value) && value.some((id) => sameId(id, choice.id)) ? 1 : null
          },
        }))
    case 'address':
      return ADDRESS_PARTS.map((part) => ({
        header: `${label} - ${TEXTS[lang].address[part]}`,
        value: (row) => {
          const address = read(row)
          return typeof address === 'object' && address !== null
            ? toCell((address as Record<string, unknown>)[part])
            : null
        },
      }))
    case 'combobox':
    case 'radio-list':
      return [
        {
          header: label,
          value: (row) => {
            const stored = read(row)
            // The old app stored some single choices as a one-element array (its report left them empty).
            const value: unknown = Array.isArray(stored) && stored.length === 1 ? (stored as unknown[])[0] : stored
            const choice = choicesOf(node).find((candidate) => sameId(value, candidate.id))
            return choice ? labelOf(choice.labels, lang, '') || null : null
          },
        },
      ]
    case 'rich-text':
      return [
        {
          header: label,
          value: (row) => {
            const value = read(row)
            return typeof value === 'string' ? toCell(htmlToText(value)) || null : null
          },
        },
      ]
    default:
      return [{ header: label, value: (row) => toCell(read(row)) }]
  }
}

interface ColumnOptions {
  lang: Lang
  /** Archived choices present in the reported values. */
  present?: PresentChoices
}

/**
 * A client file's columns (the old report's, from the client form): its id, then the reported fields, the date
 * `acceptPublipostage` last changed right after it. `client(row)`: the stored client file, null when it is gone.
 */
export const clientColumns = <Row>(
  clientFields: readonly StoredNode[],
  client: (row: Row) => { _id: ObjectId; [field: string]: unknown } | null,
  { lang, present = new Map() }: ColumnOptions,
): Column<Row>[] => [
  { header: TEXTS[lang].participantId, value: (row) => toCell(client(row)?._id) },
  ...reportedNodes(clientFields).flatMap((node) => [
    ...nodeColumns(node, lang, client, present),
    ...(node.id === 'acceptPublipostage'
      ? [
          {
            header: TEXTS[lang].acceptPublipostageModifiedOn,
            value: (row: Row) => toCell(client(row)?.acceptPublipostageModifiedOn),
          },
        ]
      : []),
  ]),
]

/**
 * A document's columns: its id (the old report left it empty: it read `id` on a stored document), then the reported
 * fields of its template, read from its `values`.
 */
export const documentColumns = <Row>(
  fields: readonly StoredNode[],
  document: (row: Row) => { _id: ObjectId; values?: unknown },
  { lang, present = new Map() }: ColumnOptions,
): Column<Row>[] => [
  { header: TEXTS[lang].documentId, value: (row) => toCell(document(row)._id) },
  ...reportedNodes(fields).flatMap((node) => nodeColumns(node, lang, (row: Row) => document(row).values, present)),
]
