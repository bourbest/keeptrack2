import type { StoredNode } from '@keeptrack/shared/document-validation'
import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'

/** A template as the API sends it (the wire format `toFormTemplate` reads). */
export interface TemplateFixture {
  id: string
  name: string
  isArchived: boolean
  isSystem?: boolean
  clientLink: 'NO_LINK' | 'MANDATORY'
  documentDate: 'USE_CREATION_DATE' | 'SET_BY_USER'
  documentStatus: 'NO_DRAFT' | 'USE_DRAFT'
  documentDateLabels: { fr: string; en: string }
  preventShortcut?: boolean
  fields: StoredNode[]
  createdOn: string
  modifiedOn: string
  [key: string]: unknown
}

// Unit test fixtures, fictitious: the templates of the dev and E2E seed (server/src/testing/seed/form-templates.ts), as
// the API sends them. The system ones are the old seed (`tools/*-data.js`) with the production revisions applied
// (address labels, notes in rich text, `clientTypeId`, `pronoun`, gender unlocked), quirks included: `columnCount: '2'`
// and `minHeight: '600'` as strings, two fields at order 2.5.

const SEED_DATE = '2019-02-17T02:52:34.712Z'

const labels = (fr: string, en: string) => ({ fr, en })

const choice = (id: string, fr: string, en: string, extra: Record<string, unknown> = {}) => ({
  id,
  labels: labels(fr, en),
  ...extra,
})

const MESSAGE_CHOICES = [
  choice('1', 'Pas de message', 'No message'),
  choice('2', 'Nom et numéro seulement', 'Name and phone only'),
  choice('3', 'Message complet', 'Full message'),
]

const clientFields: StoredNode[] = [
  { id: 'c7', controlType: 'grid', columnCount: 1, order: 0, isSystem: true, parentId: 'c0' },
  {
    id: 'c8',
    controlType: 'title',
    labels: labels('Identification', 'Identification'),
    headerLevel: 1,
    order: 0,
    parentId: 'c7',
  },
  { id: 'c1', controlType: 'grid', columnCount: '2', order: 1, parentId: 'c0' },
  {
    id: 'firstName',
    controlType: 'input',
    labels: labels('Prénom', 'First name'),
    required: true,
    maxLength: null,
    order: 0,
    isSystem: true,
    lockLabels: true,
    lockRequired: true,
    parentId: 'c1',
  },
  {
    id: 'lastName',
    controlType: 'input',
    labels: labels('Nom', 'Last name'),
    required: true,
    maxLength: null,
    order: 1,
    isSystem: true,
    lockLabels: true,
    lockRequired: true,
    parentId: 'c1',
  },
  {
    id: 'gender',
    controlType: 'radio-list',
    labels: labels('Sexe', 'Gender'),
    required: true,
    lockChoiceValues: false,
    lockRequired: false,
    choices: [choice('M', 'Homme', 'Male', { isSystem: true }), choice('F', 'Femme', 'Female', { isSystem: true })],
    order: 2,
    isSystem: true,
    parentId: 'c1',
  },
  {
    id: 'clientTypeId',
    controlType: 'combobox',
    labels: labels('Type de participant', 'Participant type'),
    required: true,
    choices: [
      choice('1', 'Participant', 'Participant'),
      choice('2', 'Proche', 'Family'),
      choice('3', 'Intervenant', 'Intervenant'),
    ],
    order: 2.5,
    isSystem: true,
    parentId: 'c1',
  },
  {
    id: 'pronoun',
    controlType: 'radio-list',
    labels: labels('Pronom', 'Pronoun'),
    required: true,
    choices: [choice('1', 'Il', 'He'), choice('2', 'Elle', 'She'), choice('3', 'Iel', 'They')],
    order: 2.5,
    isSystem: true,
    parentId: 'c1',
  },
  {
    id: 'birthDate',
    controlType: 'date',
    labels: labels('Date de naissance', 'Date of birth'),
    required: false,
    minValue: null,
    maxValue: null,
    useCurrentDateAsDefaultValue: false,
    order: 3,
    isSystem: true,
    parentId: 'c1',
  },
  {
    id: 'originId',
    controlType: 'radio-list',
    labels: labels('Lieu de résidence', 'Area'),
    required: false,
    choices: [
      choice('1', '03 - Capitale Nationale', '03 - Capitale Nationale'),
      choice('2', '12 - Chaudière-Appalaches', '12 - Chaudière-Appalaches'),
    ],
    order: 4,
    isSystem: false,
    parentId: 'c1',
  },
  { id: 'c11', controlType: 'grid', columnCount: 1, order: 2, isSystem: true, parentId: 'c0' },
  {
    id: 'notes',
    controlType: 'rich-text',
    labels: labels('Notes', 'Notes'),
    required: false,
    maxLength: null,
    order: 0,
    isSystem: true,
    parentId: 'c11',
  },
  { id: 'c9', controlType: 'grid', columnCount: 1, order: 3, parentId: 'c0' },
  {
    id: 'c10',
    controlType: 'title',
    labels: labels('Coordonnées', 'Contact info'),
    headerLevel: 1,
    order: 0,
    parentId: 'c9',
  },
  { id: 'c14', controlType: 'grid', columnCount: '2', order: 4, parentId: 'c0' },
  {
    id: 'email',
    controlType: 'input',
    labels: labels('Courriel', 'Email'),
    required: false,
    maxLength: null,
    order: 0,
    isSystem: true,
    parentId: 'c14',
  },
  {
    id: 'acceptPublipostage',
    controlType: 'checkbox',
    labels: labels('Accepte de recevoir des courriels', 'Accept to receive emails'),
    order: 1,
    isSystem: true,
    parentId: 'c14',
  },
  {
    id: 'mainPhoneNumber.value',
    controlType: 'input',
    labels: labels('Téléphone principal', 'Main phone'),
    required: false,
    maxLength: null,
    order: 2,
    isSystem: true,
    parentId: 'c14',
  },
  {
    id: 'mainPhoneNumber.messageOption',
    controlType: 'combobox',
    labels: labels('Message', 'Message'),
    required: false,
    choices: MESSAGE_CHOICES,
    order: 3,
    isSystem: true,
    parentId: 'c14',
  },
  {
    id: 'alternatePhoneNumber.value',
    controlType: 'input',
    labels: labels('Téléphone secondaire', 'Alternate phone'),
    required: false,
    maxLength: null,
    order: 4,
    isSystem: true,
    parentId: 'c14',
  },
  {
    id: 'alternatePhoneNumber.messageOption',
    controlType: 'combobox',
    labels: labels('Message', 'Message'),
    required: false,
    choices: MESSAGE_CHOICES,
    order: 5,
    isSystem: true,
    parentId: 'c14',
  },
  { id: 'c17', controlType: 'grid', columnCount: 1, order: 6, parentId: 'c0' },
  {
    id: 'addressHeader',
    controlType: 'title',
    labels: labels('Adresse', 'Address'),
    headerLevel: 1,
    order: 0,
    parentId: 'c17',
  },
  {
    id: 'address',
    controlType: 'address',
    labels: labels('adresse', 'address'),
    required: true,
    order: 1,
    isSystem: true,
    parentId: 'c17',
  },
  // Added by the organism: not system fields, shown under "Other information" on the client file.
  { id: 'c18', controlType: 'grid', columnCount: 2, order: 7, parentId: 'c0' },
  {
    id: 'c19',
    controlType: 'combobox',
    labels: labels('Langue parlée', 'Spoken language'),
    choices: [choice('1', 'Français', 'French'), choice('2', 'Anglais', 'English'), choice('3', 'Autre', 'Other')],
    order: 0,
    parentId: 'c18',
  },
  {
    id: 'c20',
    controlType: 'input',
    labels: labels('Référé par', 'Referred by'),
    maxLength: 100,
    order: 1,
    parentId: 'c18',
  },
]

export const clientFormTemplate: TemplateFixture = {
  id: CLIENT_FORM_ID,
  name: 'Participant',
  isArchived: false,
  isSystem: true,
  preventShortcut: true,
  preventReport: true,
  clientLink: 'NO_LINK',
  documentDate: 'USE_CREATION_DATE',
  documentDateLabels: labels('Date de création', 'Creation date'),
  documentStatus: 'NO_DRAFT',
  fields: clientFields,
  createdOn: SEED_DATE,
  modifiedOn: SEED_DATE,
}

export const evolutiveNoteTemplate: TemplateFixture = {
  id: EVOLUTIVE_NOTE_FORM_ID,
  name: 'Note évolutive',
  isArchived: false,
  isSystem: true,
  clientLink: 'MANDATORY',
  documentStatus: 'USE_DRAFT',
  documentDate: 'SET_BY_USER',
  documentDateLabels: labels("Date de l'échange", 'Exchange date'),
  fields: [
    { id: 'c1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0' },
    {
      id: 'minutes',
      controlType: 'input',
      labels: labels('Durée', 'Duration'),
      required: true,
      maxLength: null,
      order: 0,
      parentId: 'c1',
      isSystem: true,
    },
    {
      id: 'note',
      controlType: 'rich-text',
      labels: labels('Note', 'Note'),
      required: true,
      minHeight: '600',
      order: 1,
      parentId: 'c1',
      isSystem: true,
      lockRequired: true,
    },
  ],
  createdOn: SEED_DATE,
  modifiedOn: SEED_DATE,
}

export const MEETING_FORM_ID = '6a1f00000000000000000001'
export const REGISTRATION_FORM_ID = '6a1f00000000000000000002'
export const OLD_SURVEY_FORM_ID = '6a1f00000000000000000003'

/** Every control type and the edge cases: archived choices / columns / lines, 1–4 columns, date bounds, drafts. */
export const meetingTemplate: TemplateFixture = {
  id: MEETING_FORM_ID,
  name: 'Suivi de rencontre',
  isArchived: false,
  clientLink: 'MANDATORY',
  documentStatus: 'USE_DRAFT',
  documentDate: 'SET_BY_USER',
  documentDateLabels: labels('Date de la rencontre', 'Meeting date'),
  fields: [
    { id: 'c1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0' },
    {
      id: 'c2',
      controlType: 'title',
      labels: labels('Rencontre', 'Meeting'),
      headerLevel: 1,
      order: 0,
      parentId: 'c1',
    },
    {
      id: 'c3',
      controlType: 'paragraph',
      labels: labels('Remplir après chaque rencontre.', 'Fill in after each meeting.'),
      order: 1,
      parentId: 'c1',
    },
    { id: 'c4', controlType: 'grid', columnCount: 2, order: 1, parentId: 'c0' },
    {
      id: 'c5',
      controlType: 'combobox',
      labels: labels('Lieu', 'Place'),
      required: true,
      choices: [
        choice('1', 'Bureau', 'Office'),
        choice('2', 'Domicile', 'Home'),
        choice('3', 'Téléphone', 'Phone', { isArchived: true }),
      ],
      order: 0,
      parentId: 'c4',
    },
    {
      id: 'c6',
      controlType: 'date',
      labels: labels('Prochain suivi', 'Next follow-up'),
      required: false,
      minValue: '2020-01-01T00:00:00.000Z',
      maxValue: '2030-12-31T00:00:00.000Z',
      useCurrentDateAsDefaultValue: true,
      order: 1,
      parentId: 'c4',
    },
    { id: 'c7', controlType: 'grid', columnCount: 3, order: 2, parentId: 'c0' },
    {
      id: 'c8',
      controlType: 'radio-list',
      labels: labels('Humeur', 'Mood'),
      required: true,
      choices: [choice('1', 'Bonne', 'Good'), choice('2', 'Moyenne', 'Average'), choice('3', 'Difficile', 'Hard')],
      order: 0,
      parentId: 'c7',
    },
    {
      id: 'c9',
      controlType: 'checkbox-list',
      labels: labels('Sujets abordés', 'Topics'),
      required: false,
      choices: [
        choice('1', 'Logement', 'Housing'),
        choice('2', 'Emploi', 'Employment'),
        choice('3', 'Santé', 'Health'),
        choice('4', 'Budget', 'Budget', { isArchived: true }),
      ],
      order: 1,
      parentId: 'c7',
    },
    { id: 'c10', controlType: 'checkbox', labels: labels('Urgent', 'Urgent'), order: 2, parentId: 'c7' },
    { id: 'c11', controlType: 'grid', columnCount: 4, order: 3, parentId: 'c0' },
    {
      id: 'c12',
      controlType: 'input',
      labels: labels('Durée (min)', 'Duration (min)'),
      required: true,
      maxLength: '5',
      order: 0,
      parentId: 'c11',
    },
    {
      id: 'c13',
      controlType: 'input',
      labels: labels('Accompagnateur', 'Companion'),
      required: false,
      maxLength: 60,
      order: 1,
      parentId: 'c11',
    },
    {
      id: 'c14',
      controlType: 'textarea',
      labels: labels('Objectifs', 'Goals'),
      required: false,
      maxLength: 500,
      minHeight: '150',
      order: 2,
      parentId: 'c11',
    },
    {
      id: 'c15',
      controlType: 'textarea',
      labels: labels('Suites', 'Next steps'),
      required: false,
      maxLength: null,
      minHeight: 100,
      order: 3,
      parentId: 'c11',
    },
    { id: 'c16', controlType: 'grid', columnCount: '1', order: 4, parentId: 'c0' },
    {
      id: 'c17',
      controlType: 'rich-text',
      labels: labels('Compte rendu', 'Report'),
      required: true,
      minHeight: 300,
      order: 0,
      parentId: 'c16',
    },
    {
      id: 'c18',
      controlType: 'address',
      labels: labels('Adresse de la rencontre', 'Meeting address'),
      required: false,
      order: 1,
      parentId: 'c16',
    },
    {
      id: 'c19',
      controlType: 'table',
      labels: labels('Présences', 'Attendance'),
      columns: [
        { id: 'col1', label: 'Lundi', width: 100 },
        { id: 'col2', label: 'Mardi', width: '100' },
        { id: 'col3', label: 'Mercredi', width: 100, isArchived: true },
      ],
      lines: [
        { id: 'L1', label: 'Matin' },
        { id: 'L2', label: 'Après-midi' },
        { id: 'L3', label: 'Soir', isArchived: true },
      ],
      order: 2,
      parentId: 'c16',
    },
    // Dead control of the old editor, kept as is.
    {
      id: 'c20',
      controlType: 'file',
      labels: labels('Pièce jointe', 'Attachment'),
      maxFileSize: 1024,
      order: 3,
      parentId: 'c16',
    },
  ],
  createdOn: '2021-03-04T15:00:00.000Z',
  modifiedOn: '2023-06-10T15:00:00.000Z',
}

/** No client link, no draft, dated on creation: the quick-entry case. */
export const registrationTemplate: TemplateFixture = {
  id: REGISTRATION_FORM_ID,
  name: 'Inscription à une activité',
  isArchived: false,
  clientLink: 'NO_LINK',
  documentStatus: 'NO_DRAFT',
  documentDate: 'USE_CREATION_DATE',
  documentDateLabels: labels("Date d'inscription", 'Registration date'),
  preventReport: false,
  fields: [
    { id: 'c1', controlType: 'grid', columnCount: '3', order: 0, parentId: 'c0' },
    {
      id: 'c2',
      controlType: 'combobox',
      labels: labels('Activité', 'Activity'),
      required: true,
      choices: [choice('1', 'Cuisine collective', 'Community kitchen'), choice('2', 'Sortie', 'Outing')],
      order: 0,
      parentId: 'c1',
    },
    {
      id: 'c3',
      controlType: 'input',
      labels: labels('Nombre de personnes', 'Number of people'),
      required: true,
      maxLength: 3,
      order: 1,
      parentId: 'c1',
    },
    { id: 'c4', controlType: 'checkbox', labels: labels('Première fois', 'First time'), order: 2, parentId: 'c1' },
  ],
  createdOn: '2022-09-01T13:00:00.000Z',
  modifiedOn: '2022-09-01T13:00:00.000Z',
}

export const oldSurveyTemplate: TemplateFixture = {
  id: OLD_SURVEY_FORM_ID,
  name: 'Ancien questionnaire',
  isArchived: true,
  clientLink: 'MANDATORY',
  documentStatus: 'NO_DRAFT',
  documentDate: 'SET_BY_USER',
  documentDateLabels: labels('Date', 'Date'),
  fields: [
    { id: 'c1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0' },
    {
      id: 'c2',
      controlType: 'textarea',
      labels: labels('Commentaires', 'Comments'),
      required: false,
      maxLength: null,
      minHeight: null,
      order: 0,
      parentId: 'c1',
    },
  ],
  createdOn: '2019-05-29T12:00:00.000Z',
  modifiedOn: '2020-01-15T12:00:00.000Z',
}

// Production has more than twenty client-linked templates: enough to need a search when creating a document.
const SMALL_TEMPLATE_NAMES = [
  'Accueil et évaluation des besoins',
  "Plan d'intervention",
  "Révision du plan d'intervention",
  'Bilan de fin de suivi',
  'Demande de service',
  'Référence vers un partenaire',
  'Accompagnement au logement',
  'Accompagnement médical',
  'Accompagnement juridique',
  "Soutien à la recherche d'emploi",
  'Aide alimentaire',
  'Aide financière ponctuelle',
  'Atelier de groupe',
  'Consentement à la communication',
  'Évaluation du risque',
  'Intervention de crise',
  'Rencontre familiale',
  'Suivi téléphonique',
  'Visite à domicile',
  'Zoothérapie',
]

export const smallTemplates: TemplateFixture[] = SMALL_TEMPLATE_NAMES.map((name, index) => ({
  id: `6a1f${String(100 + index).padStart(20, '0')}`,
  name,
  isArchived: false,
  clientLink: 'MANDATORY',
  documentStatus: index % 2 ? 'NO_DRAFT' : 'USE_DRAFT',
  documentDate: 'SET_BY_USER',
  documentDateLabels: labels('Date', 'Date'),
  fields: [
    { id: 'c1', controlType: 'grid', columnCount: 1, order: 0, parentId: 'c0' },
    {
      id: 'c2',
      controlType: 'textarea',
      labels: labels('Observations', 'Observations'),
      required: false,
      maxLength: null,
      order: 0,
      parentId: 'c1',
    },
  ],
  createdOn: SEED_DATE,
  modifiedOn: SEED_DATE,
}))

export const seedFormTemplates: TemplateFixture[] = [
  clientFormTemplate,
  evolutiveNoteTemplate,
  meetingTemplate,
  registrationTemplate,
  oldSurveyTemplate,
  ...smallTemplates,
]

/**
 * The seed's legacy template (server/src/testing/seed/legacy-templates.ts, doc/plan/step-15.md 15.4) without its filler
 * sections: titles' `headerLevel` as strings, HTML in paragraph labels, an id repeated (a checkbox, then a radio list
 * without `order`), an archived radio choice, choices with `value: ''`, `isSystem: false` stated.
 */
export const legacyTemplate: TemplateFixture = {
  id: '6a1f0000000000000000c001',
  name: 'Bilan de participation',
  isArchived: false,
  isSystem: false,
  clientLink: 'MANDATORY',
  documentStatus: 'NO_DRAFT',
  documentDate: 'SET_BY_USER',
  documentDateLabels: labels('Date du bilan', 'Review date'),
  fields: [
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
    { id: 'c11', controlType: 'title', labels: labels('Repas', 'Meals'), headerLevel: '3', order: 0, parentId: 'c10' },
    { id: 'c12', controlType: 'checkbox', labels: labels('Repas pris', 'Meal taken'), order: 1, parentId: 'c10' },
    {
      id: 'c31',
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
    {
      id: 'c31',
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
  ],
  createdOn: '2019-05-28T14:00:00.000Z',
  modifiedOn: '2019-07-03T14:00:00.000Z',
}
