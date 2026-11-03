import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { ObjectId } from 'mongodb'
import type { ClientFileDoc, FormTemplateDoc } from '../db/collections'

// Fictitious client files and a reduced client form (the system ids of initdb's, the controls a client file stores),
// for the route tests.

const labels = (fr: string, en: string) => ({ fr, en })

/** The client form's nodes a test needs: names (required), a date, a rich text, a choice, a checkbox, a nested id. */
export const testClientForm = (): FormTemplateDoc => ({
  _id: new ObjectId(CLIENT_FORM_ID),
  name: 'Participant',
  isArchived: false,
  isSystem: true,
  preventShortcut: true,
  clientLink: 'NO_LINK',
  documentDate: 'USE_CREATION_DATE',
  documentStatus: 'NO_DRAFT',
  documentDateLabels: labels('Date de création', 'Creation date'),
  fields: [
    { id: 'c1', controlType: 'grid', parentId: 'c0', order: 0, columnCount: '2' },
    {
      id: 'firstName',
      controlType: 'input',
      parentId: 'c1',
      order: 0,
      required: true,
      labels: labels('Prénom', 'First name'),
    },
    {
      id: 'lastName',
      controlType: 'input',
      parentId: 'c1',
      order: 1,
      required: true,
      labels: labels('Nom', 'Last name'),
    },
    { id: 'birthDate', controlType: 'date', parentId: 'c1', order: 2, labels: labels('Naissance', 'Birth date') },
    { id: 'notes', controlType: 'rich-text', parentId: 'c1', order: 3, labels: labels('Notes', 'Notes') },
    {
      id: 'clientTypeId',
      controlType: 'combobox',
      parentId: 'c1',
      order: 4,
      required: true,
      labels: labels('Type', 'Type'),
      choices: [
        { id: '1', labels: labels('Adulte', 'Adult') },
        { id: '2', labels: labels('Enfant', 'Child') },
      ],
    },
    {
      id: 'acceptPublipostage',
      controlType: 'checkbox',
      parentId: 'c1',
      order: 5,
      labels: labels('Courriels', 'Emails'),
    },
    {
      id: 'mainPhoneNumber.value',
      controlType: 'input',
      parentId: 'c1',
      order: 6,
      labels: labels('Téléphone', 'Phone'),
    },
  ],
})

export const T0 = new Date('2024-05-01T12:00:00.000Z')

/** A stored client file (fictitious), as the old server wrote it. */
export const testClient = (
  firstName: string,
  lastName: string,
  fields: Partial<ClientFileDoc> = {},
): ClientFileDoc => ({
  _id: new ObjectId(),
  firstName,
  lastName,
  fullName: `${firstName} ${lastName}`,
  isArchived: false,
  clientTypeId: '1',
  birthDate: new Date('1990-04-12T00:00:00.000Z'),
  acceptPublipostage: false,
  acceptPublipostageModifiedOn: null,
  createdOn: T0,
  modifiedOn: T0,
  ...fields,
})
