import type { StoredNode } from '@keeptrack/shared/document-validation'
import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { ClientDocumentDoc } from '../../db/collections'
import type { Entity } from '../../db/convert'
import type { SeedTemplate } from './form-templates'

// Templates as the organism built them in the old editor (doc/plan/step-15.md, 15.4), and documents on them: titles'
// `headerLevel` as strings, HTML in paragraph labels, a node id repeated (a checkbox, then a radio list without
// `order`: the old app kept the last one), archived radio choices, choices with `value: ''`, `isSystem: false` stated,
// two templates of the same name (one archived, with a document), more than a hundred nodes. And an evolution note
// keeping the value of a removed date field (`c3`, a `Date`). Fixed values, no draw: every text fictitious.

const DAY_MS = 86_400_000

/** The active one: every legacy shape of the old editor. */
export const LEGACY_TEMPLATE_ID = '6a1f0000000000000000c001'
/** Its archived homonym, with one document. */
export const LEGACY_ARCHIVED_TEMPLATE_ID = '6a1f0000000000000000c002'
export const LEGACY_TEMPLATE_NAME = 'Bilan de participation'

/** On the legacy template, valid: the repeated id holds the radio list's choice, an archived choice is kept. */
export const LEGACY_REPEATED_ID_DOCUMENT_ID = '6a1f0000000000000000c101'
/** On the legacy template, the repeated id's value missing: refused on that field (as production's one). */
export const LEGACY_REPEATED_ID_MISSING_ID = '6a1f0000000000000000c102'
/** On the archived homonym. */
export const LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID = '6a1f0000000000000000c103'
/** An evolution note by `author` with the value of a removed date field (`c3`), stored as a `Date`. */
export const LEGACY_ORPHAN_DATE_NOTE_ID = '6a1f0000000000000000c104'

/** The id the checkbox and the radio list share. */
export const REPEATED_NODE_ID = 'c31'

/** Errors `validateValues` gives each document (as the old server: the last node of an id only). */
export const LEGACY_TEMPLATE_SERVER_ERRORS: Record<string, Record<string, string> | undefined> = {
  [LEGACY_REPEATED_ID_DOCUMENT_ID]: undefined,
  [LEGACY_REPEATED_ID_MISSING_ID]: { [REPEATED_NODE_ID]: 'required' },
  [LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID]: undefined,
  [LEGACY_ORPHAN_DATE_NOTE_ID]: undefined,
}

export const LEGACY_TEMPLATE_DOCUMENT_IDS = Object.keys(LEGACY_TEMPLATE_SERVER_ERRORS)

/** The questions filling the template to production's largest (274 nodes): a section of three each, 276 nodes in all. */
export const FILLER_SECTIONS = 65

const labels = (fr: string, en: string) => ({ fr, en })

/** As the old editor wrote them: `value: ''` on some choices. */
const choice = (id: string, fr: string, en: string, extra: Record<string, unknown> = {}) => ({
  id,
  labels: labels(fr, en),
  ...extra,
})

const fillerNodes = (): StoredNode[] =>
  Array.from({ length: FILLER_SECTIONS }, (_, index): StoredNode[] => {
    const grid = `c${100 + index * 4}`
    const number = index + 1
    return [
      { id: grid, controlType: 'grid', columnCount: '3', order: 4 + index, parentId: 'c0' },
      {
        id: `c${101 + index * 4}`,
        controlType: 'input',
        labels: labels(`Question ${number}`, `Question ${number}`),
        required: false,
        maxLength: null,
        order: 0,
        parentId: grid,
      },
      {
        id: `c${102 + index * 4}`,
        controlType: 'textarea',
        labels: labels(`Précision ${number}`, `Detail ${number}`),
        required: false,
        maxLength: null,
        minHeight: 100,
        order: 1,
        parentId: grid,
      },
      {
        id: `c${103 + index * 4}`,
        controlType: 'checkbox',
        labels: labels(`À revoir ${number}`, `To review ${number}`),
        order: 2,
        parentId: grid,
      },
    ]
  }).flat()

const legacyFields: StoredNode[] = [
  { id: 'c1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0' },
  { id: 'c2', controlType: 'title', labels: labels('Bilan', 'Review'), headerLevel: '2', order: 0, parentId: 'c1' },
  {
    id: 'c3',
    controlType: 'paragraph',
    labels: labels('<p>Remplir avec le participant.<br>Une fois par mois.</p>', 'Fill in with the participant.'),
    order: 1,
    parentId: 'c1',
  },
  {
    id: 'c4',
    controlType: 'paragraph',
    labels: labels('<b>Important :</b> à garder confidentiel.', '<p><b>Important:</b> keep it confidential.</p>'),
    order: 2,
    parentId: 'c1',
  },
  { id: 'c5', controlType: 'grid', columnCount: '3', order: 1, parentId: 'c0' },
  {
    id: 'c7',
    controlType: 'radio-list',
    labels: labels('Assiduité', 'Attendance'),
    required: true,
    choices: [
      choice('1', 'Régulière', 'Regular'),
      choice('2', 'Irrégulière', 'Irregular', { isArchived: true }),
      choice('3', 'Rare', 'Rare', { value: '' }),
    ],
    order: 0,
    parentId: 'c5',
  },
  {
    id: 'c8',
    controlType: 'combobox',
    labels: labels('Transport', 'Transportation'),
    required: false,
    choices: [choice('1', 'Autobus', 'Bus', { value: '' }), choice('2', 'Voiture', 'Car', { value: '' })],
    order: 1,
    parentId: 'c5',
  },
  {
    id: 'c9',
    controlType: 'checkbox-list',
    labels: labels('Activités', 'Activities'),
    required: false,
    choices: [choice('1', 'Cuisine', 'Cooking', { value: '' }), choice('2', 'Jardin', 'Garden', { value: '' })],
    order: 2,
    parentId: 'c5',
  },
  { id: 'c10', controlType: 'grid', columnCount: 1, order: 2, parentId: 'c0' },
  {
    id: 'c11',
    controlType: 'title',
    labels: labels('Repas', 'Meals'),
    headerLevel: '3',
    order: 0,
    parentId: 'c10',
  },
  { id: 'c12', controlType: 'checkbox', labels: labels('Repas pris', 'Meal taken'), order: 1, parentId: 'c10' },
  // Shadowed by the radio list below: the old app never showed nor validated it.
  {
    id: REPEATED_NODE_ID,
    controlType: 'checkbox',
    labels: labels('Collation prise', 'Snack taken'),
    order: 2,
    parentId: 'c10',
  },
  { id: 'c18', controlType: 'grid', columnCount: 1, order: 3, parentId: 'c0' },
  {
    id: 'c19',
    controlType: 'title',
    labels: labels('Appréciation', 'Feedback'),
    headerLevel: '4',
    order: 0,
    parentId: 'c18',
  },
  // No `order`: the old app (lodash `sortBy`) put it last in its section.
  {
    id: REPEATED_NODE_ID,
    controlType: 'radio-list',
    labels: labels('Satisfaction', 'Satisfaction'),
    required: true,
    choices: [
      choice('1', 'Satisfait', 'Satisfied'),
      choice('2', 'Neutre', 'Neutral'),
      choice('3', 'Insatisfait', 'Dissatisfied'),
    ],
    parentId: 'c18',
  },
  {
    id: 'c20',
    controlType: 'title',
    labels: labels('Suivi', 'Follow-up'),
    headerLevel: 1,
    order: 1,
    parentId: 'c18',
  },
  ...fillerNodes(),
]

export const legacyTemplates: SeedTemplate[] = [
  {
    id: LEGACY_TEMPLATE_ID,
    name: LEGACY_TEMPLATE_NAME,
    isArchived: false,
    isSystem: false,
    clientLink: 'MANDATORY',
    documentStatus: 'NO_DRAFT',
    documentDate: 'SET_BY_USER',
    documentDateLabels: labels('Date du bilan', 'Review date'),
    fields: legacyFields,
    createdOn: '2019-05-28T14:00:00.000Z',
    modifiedOn: '2019-07-03T14:00:00.000Z',
  },
  {
    id: LEGACY_ARCHIVED_TEMPLATE_ID,
    name: LEGACY_TEMPLATE_NAME,
    isArchived: true,
    isSystem: false,
    clientLink: 'MANDATORY',
    documentStatus: 'NO_DRAFT',
    documentDate: 'SET_BY_USER',
    documentDateLabels: labels('Date', 'Date'),
    fields: [
      { id: 'c1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0' },
      {
        id: 'c2',
        controlType: 'textarea',
        labels: labels('Commentaires du bilan', 'Review comments'),
        required: false,
        maxLength: null,
        minHeight: 100,
        order: 0,
        parentId: 'c1',
      },
    ],
    createdOn: '2019-04-02T14:00:00.000Z',
    modifiedOn: '2019-05-28T14:00:00.000Z',
  },
]

type Author = Pick<Entity<ClientDocumentDoc>, 'ownerId' | 'authorName' | 'authorRole'>

/** UTC midnight, as the old server stores days. */
const isoDay = (date: Date) => `${date.toISOString().slice(0, 10)}T00:00:00.000Z`

/** The fillers' values as the old form left them: empty texts, boxes unchecked. */
const fillerValues = (): Record<string, unknown> =>
  Object.fromEntries(
    Array.from({ length: FILLER_SECTIONS }, (_, index): [string, unknown][] => [
      [`c${101 + index * 4}`, ''],
      [`c${102 + index * 4}`, ''],
      [`c${103 + index * 4}`, false],
    ]).flat(),
  )

/** The legacy template's values: titles and paragraphs as `''`, the shared id holding the radio list's choice. */
export const legacyValues = (repeated: Record<string, unknown>): Record<string, unknown> => ({
  c2: '',
  c3: '',
  c4: '',
  c7: '2',
  c8: '1',
  c9: ['2'],
  c11: '',
  c12: true,
  ...repeated,
  c19: '',
  c20: '',
  ...fillerValues(),
  c101: 'Participe aux ateliers du mardi.',
})

/** The documents of `clientId` on the legacy templates and the note, by `author`. After every draw of the seed. */
export const legacyTemplateDocuments = (clientId: string, author: Author, now: Date): Entity<ClientDocumentDoc>[] => {
  const document = (
    id: string,
    formId: string,
    daysAgo: number,
    values: Record<string, unknown>,
  ): Entity<ClientDocumentDoc> => {
    const createdOn = new Date(now.getTime() - daysAgo * DAY_MS)
    return {
      id,
      formId,
      clientId,
      status: 'COMPLETE',
      documentDate: isoDay(createdOn),
      values,
      ...author,
      isArchived: false,
      createdOn: createdOn.toISOString(),
      modifiedOn: createdOn.toISOString(),
    }
  }
  return [
    document(LEGACY_REPEATED_ID_DOCUMENT_ID, LEGACY_TEMPLATE_ID, 950, legacyValues({ [REPEATED_NODE_ID]: '2' })),
    document(LEGACY_REPEATED_ID_MISSING_ID, LEGACY_TEMPLATE_ID, 940, legacyValues({})),
    document(LEGACY_ARCHIVED_TEMPLATE_DOCUMENT_ID, LEGACY_ARCHIVED_TEMPLATE_ID, 1200, {
      c2: 'Bilan fait avant le changement de modèle.',
    }),
    document(LEGACY_ORPHAN_DATE_NOTE_ID, EVOLUTIVE_NOTE_FORM_ID, 930, {
      minutes: '45',
      note: '<p>Appel de suivi, rendez-vous fixé.</p>',
      // A date field the organism removed from the note: the old server kept its value, a Date.
      c3: new Date(isoDay(new Date(now.getTime() - 935 * DAY_MS))),
    }),
  ]
}
