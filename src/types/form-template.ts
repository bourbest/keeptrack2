import type { Labels, Passthrough } from './common'
import type { DateOnly } from './date-only'

/** System templates: the client file (its values are the client's) and the evolution note. */
export const CLIENT_FORM_ID = '5bf88f6c0eb2621ae8703175'
export const EVOLUTIVE_NOTE_FORM_ID = '5c68cc728942ac414cc80f58'

export const CONTROL_TYPES = [
  'input',
  'textarea',
  'rich-text',
  'checkbox',
  'checkbox-list',
  'radio-list',
  'combobox',
  'date',
  'title',
  'paragraph',
  'address',
  'table',
] as const

export type ControlType = (typeof CONTROL_TYPES)[number]

export const COLUMN_COUNTS = [1, 2, 3, 4] as const

export type ColumnCount = (typeof COLUMN_COUNTS)[number]

/** Archived choices, columns and lines are hidden from new entries but still render existing values. */
export interface Choice {
  id: string
  labels: Labels
  isArchived: boolean
  /** Part of a system field: cannot be removed. */
  isSystem: boolean
  passthrough?: Passthrough
}

export interface TableColumn {
  id: string
  label: string
  width: number | null
  isArchived: boolean
  passthrough?: Passthrough
}

export interface TableLine {
  id: string
  label: string
  isArchived: boolean
  passthrough?: Passthrough
}

/** What a system template locks on a field, in the editor. */
export interface FieldLocks {
  lockLabels: boolean
  lockRequired: boolean
  lockChoiceValues: boolean
  lockMaxLength: boolean
  lockMinValue: boolean
  lockMaxValue: boolean
}

interface FieldBase<T extends ControlType> extends FieldLocks {
  /** Value key in the document; may be dotted (`mainPhoneNumber.value`, see `FieldValues`). */
  id: string
  controlType: T
  labels: Labels
  /** Part of a system template: cannot be removed. */
  isSystem: boolean
  passthrough?: Passthrough
}

interface RequirableField {
  required: boolean
}

export interface InputField extends FieldBase<'input'>, RequirableField {
  maxLength: number | null
}

export interface TextareaField extends FieldBase<'textarea'>, RequirableField {
  maxLength: number | null
  /** Pixels. */
  minHeight: number | null
}

export interface RichTextField extends FieldBase<'rich-text'>, RequirableField {
  /** Pixels. */
  minHeight: number | null
}

export type CheckboxField = FieldBase<'checkbox'>

export interface ChoiceField<T extends 'checkbox-list' | 'radio-list' | 'combobox'>
  extends FieldBase<T>, RequirableField {
  choices: Choice[]
}

export interface DateField extends FieldBase<'date'>, RequirableField {
  minValue: DateOnly | null
  maxValue: DateOnly | null
  useCurrentDateAsDefaultValue: boolean
}

export interface TitleField extends FieldBase<'title'> {
  headerLevel: number
}

export type ParagraphField = FieldBase<'paragraph'>

export interface AddressField extends FieldBase<'address'>, RequirableField {}

export interface TableField extends FieldBase<'table'> {
  columns: TableColumn[]
  lines: TableLine[]
}

export type FormField =
  | InputField
  | TextareaField
  | RichTextField
  | CheckboxField
  | ChoiceField<'checkbox-list'>
  | ChoiceField<'radio-list'>
  | ChoiceField<'combobox'>
  | DateField
  | TitleField
  | ParagraphField
  | AddressField
  | TableField

/** A row of the template: its fields laid out on 1 to 4 columns. Templates are two levels deep, never more. */
export interface FormGrid {
  id: string
  columnCount: ColumnCount
  isSystem: boolean
  fields: FormField[]
  passthrough?: Passthrough
}

export type ClientLinkOption = 'none' | 'mandatory'

/** Where a document's date comes from: the creation day, or a date entered by the user. */
export type DocumentDateOption = 'creation' | 'entered'

export interface FormTemplate {
  id: string
  name: string
  isArchived: boolean
  isSystem: boolean
  clientLink: ClientLinkOption
  /** Documents can be saved as drafts (incomplete) before being completed. */
  usesDraft: boolean
  documentDate: DocumentDateOption
  documentDateLabels: Labels
  /** Cannot be the target of a form shortcut. */
  preventShortcut: boolean
  grids: FormGrid[]
  createdOn: Date
  modifiedOn: Date
  passthrough?: Passthrough
}
