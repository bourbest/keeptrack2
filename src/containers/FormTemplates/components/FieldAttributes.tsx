import { Chip, Stack, Typography } from '@mui/material'
import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledDateField from '@src/components/Form/ControlledDateField'
import ControlledNumberField from '@src/components/Form/ControlledNumberField'
import ControlledRichText from '@src/components/Form/ControlledRichText'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import type { FormField } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'
import { editorPath } from '../template-editor-schema'
import ChoicesEditor from './ChoicesEditor'
import type { EditorForm } from './FormTemplateEditor-hooks'
import TableRowsEditor from './TableRowsEditor'

interface FieldAttributesProps {
  form: EditorForm
  field: FormField
  /** The field's path (`grids.0.fields.2`). */
  path: string
}

const HEADER_LEVELS = [1, 2, 3, 4]

/** A read-only text field keeps its value selectable, unlike a disabled one. */
const readOnly = (locked: boolean) => (locked ? { htmlInput: { readOnly: true } } : undefined)

/** The selected field's attributes, by type; a system template's locks make some read-only. */
const FieldAttributes = ({ form, field, path }: FieldAttributesProps) => {
  const { t } = useTranslation()
  const { control } = form
  const at = (attribute: string) => editorPath(`${path}.${attribute}`)
  const labelsRequired = field.controlType !== 'address' && field.controlType !== 'table'

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h3">{t(`enum.controlType.${field.controlType}`)}</Typography>
        {field.isSystem && <Chip size="small" label={t('formTemplates.system')} />}
      </Stack>

      {field.controlType === 'paragraph' ? (
        <>
          <ControlledRichText
            control={control}
            name={at('labels.fr')}
            label={t('formTemplates.attributes.textFr')}
            required
            minHeight={120}
            disabled={field.lockLabels}
          />
          <ControlledRichText
            control={control}
            name={at('labels.en')}
            label={t('formTemplates.attributes.textEn')}
            required
            minHeight={120}
            disabled={field.lockLabels}
          />
        </>
      ) : (
        <>
          <ControlledTextField
            control={control}
            name={at('labels.fr')}
            label={t('formTemplates.attributes.labelFr')}
            required={labelsRequired}
            fullWidth
            slotProps={readOnly(field.lockLabels)}
          />
          <ControlledTextField
            control={control}
            name={at('labels.en')}
            label={t('formTemplates.attributes.labelEn')}
            required={labelsRequired}
            fullWidth
            slotProps={readOnly(field.lockLabels)}
          />
        </>
      )}

      {'required' in field && (
        <ControlledCheckbox
          control={control}
          name={at('required')}
          label={t('formTemplates.attributes.required')}
          disabled={field.lockRequired}
        />
      )}

      {(field.controlType === 'input' || field.controlType === 'textarea') && (
        <ControlledNumberField
          control={control}
          name={at('maxLength')}
          label={t('formTemplates.attributes.maxLength')}
          helperText={t('formTemplates.attributes.maxLengthHelp')}
          fullWidth
          slotProps={{ htmlInput: { min: 1, max: 4096, step: 1, readOnly: field.lockMaxLength } }}
        />
      )}

      {(field.controlType === 'textarea' || field.controlType === 'rich-text') && (
        <ControlledNumberField
          control={control}
          name={at('minHeight')}
          label={t('formTemplates.attributes.minHeight')}
          helperText={t('formTemplates.attributes.minHeightHelp')}
          fullWidth
          slotProps={{ htmlInput: { min: 100, max: 1024, step: 1 } }}
        />
      )}

      {field.controlType === 'date' && (
        <>
          <ControlledCheckbox
            control={control}
            name={at('useCurrentDateAsDefaultValue')}
            label={t('formTemplates.attributes.todayByDefault')}
          />
          <ControlledDateField
            control={control}
            name={at('minValue')}
            label={t('formTemplates.attributes.minValue')}
            fullWidth
            disabled={field.lockMinValue}
          />
          <ControlledDateField
            control={control}
            name={at('maxValue')}
            label={t('formTemplates.attributes.maxValue')}
            fullWidth
            disabled={field.lockMaxValue}
          />
        </>
      )}

      {field.controlType === 'title' && (
        <ControlledSelect
          control={control}
          name={at('headerLevel')}
          label={t('formTemplates.attributes.headerLevel')}
          options={HEADER_LEVELS.map((level) => ({ value: level, label: String(level) }))}
          fullWidth
        />
      )}

      {(field.controlType === 'radio-list' ||
        field.controlType === 'checkbox-list' ||
        field.controlType === 'combobox') && <ChoicesEditor form={form} path={path} locked={field.lockChoiceValues} />}

      {field.controlType === 'table' && (
        <>
          <TableRowsEditor form={form} path={path} kind="columns" />
          <TableRowsEditor form={form} path={path} kind="lines" />
        </>
      )}
    </Stack>
  )
}

export default FieldAttributes
