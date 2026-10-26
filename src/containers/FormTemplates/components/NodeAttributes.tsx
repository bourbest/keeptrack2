import { Stack, Typography } from '@mui/material'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import { COLUMN_COUNTS, type FormGrid } from '@src/types/form-template'
import { useTranslation } from 'react-i18next'
import { findNode } from '../template-editor'
import { editorPath } from '../template-editor-schema'
import FieldAttributes from './FieldAttributes'
import type { EditorForm } from './FormTemplateEditor-hooks'

interface NodeAttributesProps {
  form: EditorForm
  grids: FormGrid[]
  selectedId: string | undefined
}

/**
 * The attributes of the selected section or field, bound to its path in the form: each keystroke updates the canvas.
 * Remounted when the node or its path changes.
 */
const NodeAttributes = ({ form, grids, selectedId }: NodeAttributesProps) => {
  const { t } = useTranslation()
  const location = selectedId ? findNode(grids, selectedId) : undefined

  if (!location) {
    return (
      <Typography color="text.secondary" sx={{ py: 2 }}>
        {t('formTemplates.attributes.nothingSelected')}
      </Typography>
    )
  }
  if (location.kind === 'field') {
    return (
      <FieldAttributes
        key={`${location.field.id}:${location.path}`}
        form={form}
        field={location.field}
        path={location.path}
      />
    )
  }
  return (
    <Stack key={`${location.grid.id}:${location.path}`} spacing={2}>
      <Typography variant="h3">{t('formTemplates.attributes.section', { number: location.gridIndex + 1 })}</Typography>
      <ControlledSelect
        control={form.control}
        name={editorPath(`${location.path}.columnCount`)}
        label={t('formTemplates.attributes.columnCount')}
        options={COLUMN_COUNTS.map((count) => ({ value: count, label: String(count) }))}
        fullWidth
      />
    </Stack>
  )
}

export default NodeAttributes
