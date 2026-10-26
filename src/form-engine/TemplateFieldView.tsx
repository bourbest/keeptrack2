import { Typography } from '@mui/material'
import { fromQuillHtml } from '@src/components/Form/quill-html'
import { richTextContentSx } from '@src/components/Form/rich-text-styles'
import { useFormatDay } from '@src/hooks/useFormatDay'
import { isDateOnly } from '@src/types/date-only'
import type { AddressValue, FieldValues, TableValue } from '@src/types/field-value'
import type { Choice, FormField } from '@src/types/form-template'
import { useCallback, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import HtmlContent from './HtmlContent'
import { getPath } from './template-fields'
import TemplateParagraph from './TemplateParagraph'
import TemplateTable from './TemplateTable'
import TemplateTitle from './TemplateTitle'
import { useLabel } from './useLabel'

/** Plain text keeps its line breaks. */
const Text = ({ value }: { value: unknown }) => (
  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
    {typeof value === 'string' ? value : ''}
  </Typography>
)

const LabeledValue = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <Typography variant="subtitle2" color="text.secondary">
      {label}
    </Typography>
    {children}
  </div>
)

const AddressText = ({ value }: { value: Partial<AddressValue> | undefined }) => {
  const { t } = useTranslation()
  const { civicNumber, streetName, app, city, postalCode } = value ?? {}
  const street = [civicNumber, streetName].filter(Boolean).join(' ')
  return (
    <Typography>
      {[street, app && t('formEngine.address.appShort', { app })].filter(Boolean).join(', ')}
      <br />
      {[city, postalCode].filter(Boolean).join(', ')}
    </Typography>
  )
}

/** Choice labels of the stored ids, archived choices included; an unknown id shows nothing. */
const useChoiceLabels = () => {
  const label = useLabel()
  return useCallback(
    (choices: Choice[], ids: unknown) =>
      (Array.isArray(ids) ? ids : [ids])
        .map((id) => choices.find((choice) => choice.id === id))
        .filter((choice) => choice !== undefined)
        .map((choice) => label(choice.labels))
        .join(', '),
    [label],
  )
}

interface TemplateFieldViewProps {
  field: FormField
  values: FieldValues
  /** See `TemplateTitle`. */
  headingOffset?: number
}

/** One template field, read-only: its label and its value. */
const TemplateFieldView = ({ field, values, headingOffset }: TemplateFieldViewProps) => {
  const { t } = useTranslation()
  const label = useLabel()
  const formatDay = useFormatDay()
  const choiceLabels = useChoiceLabels()
  const value = getPath(values, field.id)

  switch (field.controlType) {
    case 'title':
      return <TemplateTitle field={field} headingOffset={headingOffset} />
    case 'paragraph':
      return <TemplateParagraph field={field} />
    case 'table':
      return (
        <TemplateTable
          field={field}
          renderCell={(line, column) => <Text value={(value as TableValue | undefined)?.[line.id]?.[column.id]} />}
        />
      )
    case 'input':
    case 'textarea':
      return (
        <LabeledValue label={label(field.labels)}>
          <Text value={value} />
        </LabeledValue>
      )
    case 'rich-text':
      return (
        <LabeledValue label={label(field.labels)}>
          {typeof value === 'string' && <HtmlContent html={fromQuillHtml(value)} sx={richTextContentSx} />}
        </LabeledValue>
      )
    case 'checkbox':
      return (
        <LabeledValue label={label(field.labels)}>
          <Typography>{value === true ? t('formEngine.yes') : t('formEngine.no')}</Typography>
        </LabeledValue>
      )
    case 'checkbox-list':
    case 'radio-list':
    case 'combobox':
      return (
        <LabeledValue label={label(field.labels)}>
          <Typography>{choiceLabels(field.choices, value)}</Typography>
        </LabeledValue>
      )
    case 'date':
      return (
        <LabeledValue label={label(field.labels)}>
          <Typography>{isDateOnly(value) ? formatDay(value) : ''}</Typography>
        </LabeledValue>
      )
    case 'address':
      return (
        <LabeledValue label={label(field.labels)}>
          <AddressText value={value as Partial<AddressValue> | undefined} />
        </LabeledValue>
      )
  }
}

export default TemplateFieldView
