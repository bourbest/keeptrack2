import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledCheckboxList from '@src/components/Form/ControlledCheckboxList'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledRadioGroup from '@src/components/Form/ControlledRadioGroup'
import ControlledRichText from '@src/components/Form/ControlledRichText'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import type { ChoiceField, FormField } from '@src/types/form-template'
import { useWatch, type Control, type FieldPath } from 'react-hook-form'
import AddressInput from './AddressInput'
import { getChoiceOptions, getComboboxOptions } from './choice-options'
import type { TemplateFormValues } from './template-schema'
import { valuePath } from './template-fields'
import TemplateParagraph from './TemplateParagraph'
import TemplateTable from './TemplateTable'
import TemplateTitle from './TemplateTitle'
import { useLabel, useLanguage } from './useLabel'

type EngineControl = Control<TemplateFormValues>

/** A form path built from template ids, which the form's static type cannot know. */
const pathOf = (path: string) => path as FieldPath<TemplateFormValues>

const DEFAULT_TEXTAREA_HEIGHT = 100
const DEFAULT_RICH_TEXT_HEIGHT = 300

interface ChoiceInputProps {
  field: ChoiceField<'checkbox-list' | 'radio-list' | 'combobox'>
  control: EngineControl
}

const ChoiceInput = ({ field, control }: ChoiceInputProps) => {
  const label = useLabel()
  const language = useLanguage()
  const name = pathOf(valuePath(field))
  const selected = useWatch({ control, name })
  const common = { control, name, label: label(field.labels), required: field.required }

  switch (field.controlType) {
    case 'checkbox-list':
      return <ControlledCheckboxList {...common} options={getChoiceOptions(field.choices, selected, language)} />
    case 'radio-list':
      return <ControlledRadioGroup {...common} options={getChoiceOptions(field.choices, selected, language)} />
    case 'combobox':
      return <ControlledSelect {...common} fullWidth options={getComboboxOptions(field.choices, selected, language)} />
  }
}

/** The entry control of one template field. */
const TemplateFieldInput = ({ field, control }: { field: FormField; control: EngineControl }) => {
  const label = useLabel()
  const name = pathOf(valuePath(field))

  switch (field.controlType) {
    case 'input':
      return (
        <ControlledTextField
          control={control}
          name={name}
          label={label(field.labels)}
          required={field.required}
          fullWidth
          slotProps={{ htmlInput: { maxLength: field.maxLength ?? undefined } }}
        />
      )
    case 'textarea':
      return (
        <ControlledTextField
          control={control}
          name={name}
          label={label(field.labels)}
          required={field.required}
          fullWidth
          multiline
          slotProps={{
            htmlInput: {
              maxLength: field.maxLength ?? undefined,
              style: { minHeight: field.minHeight ?? DEFAULT_TEXTAREA_HEIGHT },
            },
          }}
        />
      )
    case 'rich-text':
      return (
        <ControlledRichText
          control={control}
          name={name}
          label={label(field.labels)}
          required={field.required}
          minHeight={field.minHeight ?? DEFAULT_RICH_TEXT_HEIGHT}
        />
      )
    case 'checkbox':
      return <ControlledCheckbox control={control} name={name} label={label(field.labels)} />
    case 'checkbox-list':
    case 'radio-list':
    case 'combobox':
      return <ChoiceInput field={field} control={control} />
    case 'date':
      return (
        <ControlledDateField
          control={control}
          name={name}
          label={label(field.labels)}
          required={field.required}
          min={field.minValue}
          max={field.maxValue}
          fullWidth
        />
      )
    case 'address':
      return <AddressInput field={field} control={control} />
    case 'table':
      return (
        <TemplateTable
          field={field}
          renderCell={(line, column) => (
            <ControlledTextField
              control={control}
              name={pathOf(`${name}.${line.id}.${column.id}`)}
              multiline
              fullWidth
              size="small"
              slotProps={{ htmlInput: { 'aria-label': `${line.label} — ${column.label}` } }}
            />
          )}
        />
      )
    case 'title':
      return <TemplateTitle field={field} />
    case 'paragraph':
      return <TemplateParagraph field={field} />
  }
}

export default TemplateFieldInput
