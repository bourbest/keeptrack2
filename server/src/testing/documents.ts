import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import { ObjectId } from 'mongodb'
import type { ClientDocumentDoc, FormTemplateDoc } from '../db/collections'
import { T0 } from './clients'

// Fictitious templates and documents for the route tests.

const labels = (fr: string, en: string) => ({ fr, en })

const template = (fields: Partial<FormTemplateDoc>): FormTemplateDoc => ({
  _id: new ObjectId(),
  name: 'Modèle',
  isArchived: false,
  clientLink: 'MANDATORY',
  documentDate: 'SET_BY_USER',
  documentStatus: 'USE_DRAFT',
  documentDateLabels: labels('Date', 'Date'),
  fields: [],
  createdOn: T0,
  modifiedOn: T0,
  ...fields,
})

/** The evolution note (its system id), tied to a client file, with drafts. */
export const testNoteForm = () =>
  template({
    _id: new ObjectId(EVOLUTIVE_NOTE_FORM_ID),
    name: 'Note évolutive',
    isSystem: true,
    fields: [
      { id: 'c1', controlType: 'grid', parentId: 'c0', order: 0, columnCount: 1 },
      { id: 'c2', controlType: 'rich-text', parentId: 'c1', order: 0, required: true, labels: labels('Note', 'Note') },
    ],
  })

/** Tied to a client file (`MANDATORY`): a required text, a date with a minimum, a rich text, a choice list. */
export const testMeetingForm = () =>
  template({
    name: 'Suivi de rencontre',
    fields: [
      { id: 'c1', controlType: 'grid', parentId: 'c0', order: 0, columnCount: '2' },
      { id: 'c2', controlType: 'input', parentId: 'c1', order: 0, required: true, labels: labels('Sujet', 'Topic') },
      {
        id: 'c3',
        controlType: 'date',
        parentId: 'c1',
        order: 1,
        minValue: '2000-01-01T00:00:00.000Z',
        labels: labels('Rencontre', 'Meeting'),
      },
      { id: 'c4', controlType: 'rich-text', parentId: 'c1', order: 2, labels: labels('Notes', 'Notes') },
      {
        id: 'c5',
        controlType: 'checkbox-list',
        parentId: 'c1',
        order: 3,
        labels: labels('Thèmes', 'Topics'),
        choices: [
          { id: '1', labels: labels('Logement', 'Housing') },
          { id: '2', labels: labels('Emploi', 'Work') },
        ],
      },
    ],
  })

/** Not tied to a client file (`NO_LINK`): its documents' `clientId` is stored as received (a string, or null). */
export const testRegistrationForm = () =>
  template({
    name: 'Inscription',
    clientLink: 'NO_LINK',
    documentDate: 'USE_CREATION_DATE',
    documentStatus: 'NO_DRAFT',
    fields: [{ id: 'c2', controlType: 'input', parentId: 'c0', order: 0, labels: labels('Activité', 'Activity') }],
  })

/** A stored document (fictitious), as the old server wrote it. */
export const testDocument = (
  form: Pick<FormTemplateDoc, '_id'>,
  ownerId: ObjectId,
  clientId: ClientDocumentDoc['clientId'],
  fields: Partial<ClientDocumentDoc> = {},
): ClientDocumentDoc => ({
  _id: new ObjectId(),
  formId: form._id,
  clientId,
  status: 'COMPLETE',
  documentDate: new Date('2024-04-30T00:00:00.000Z'),
  values: { c2: 'Suivi' },
  isArchived: false,
  ownerId,
  authorName: 'Prénom Auteur',
  authorRole: 'INTER',
  createdOn: T0,
  modifiedOn: T0,
  ...fields,
})
