import { Box, Button, InputAdornment, Stack, Typography } from '@mui/material'
import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledNumberField from '@src/components/Form/ControlledNumberField'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import type { TableColumn, TableLine } from '@src/types/form-template'
import { Eye, EyeOff, Plus } from 'lucide-react'
import { useState } from 'react'
import { useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { newColumn, newLine } from '../template-editor'
import { editorPath } from '../template-editor-schema'
import type { EditorForm } from './FormTemplateEditor-hooks'

interface TableRowsEditorProps {
  form: EditorForm
  /** The table field's path (`grids.0.fields.2`). */
  path: string
  kind: 'columns' | 'lines'
}

/** A table's columns (label, width, archived) or lines (label, archived); never deleted (documents keep their ids). */
const TableRowsEditor = ({ form, path, kind }: TableRowsEditorProps) => {
  const { t } = useTranslation()
  const name = `${path}.${kind}`
  const rows = useWatch({ control: form.control, name: editorPath(name) }) as (TableColumn | TableLine)[]
  const [showArchived, setShowArchived] = useState(false)
  const hasArchived = rows.some((row) => row.isArchived)

  const add = () => {
    const added = kind === 'columns' ? newColumn(rows as TableColumn[]) : newLine(rows)
    form.setValue(editorPath(name), [...rows, added], { shouldDirty: true })
  }

  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle2">{t(`formTemplates.attributes.${kind}`)}</Typography>
      {kind === 'columns' && (
        <Typography variant="body2" color="text.secondary">
          {t('formTemplates.attributes.firstColumnHint')}
        </Typography>
      )}
      {rows.map(
        (row, index) =>
          (showArchived || !row.isArchived) && (
            <Box key={row.id} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Stack spacing={1.5}>
                <ControlledTextField
                  control={form.control}
                  name={editorPath(`${name}.${index}.label`)}
                  label={t('formTemplates.attributes.label')}
                  size="small"
                  fullWidth
                />
                {kind === 'columns' && (
                  <ControlledNumberField
                    control={form.control}
                    name={editorPath(`${name}.${index}.width`)}
                    label={t('formTemplates.attributes.width')}
                    size="small"
                    fullWidth
                    slotProps={{
                      htmlInput: { min: 1, step: 1 },
                      input: { endAdornment: <InputAdornment position="end">px</InputAdornment> },
                    }}
                  />
                )}
                <ControlledCheckbox
                  control={form.control}
                  name={editorPath(`${name}.${index}.isArchived`)}
                  label={t('formTemplates.attributes.archived')}
                />
              </Stack>
            </Box>
          ),
      )}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
        <Button size="small" startIcon={<Plus size={16} />} onClick={add}>
          {t(`formTemplates.attributes.add.${kind}`)}
        </Button>
        {hasArchived && (
          <Button
            size="small"
            startIcon={showArchived ? <EyeOff size={16} /> : <Eye size={16} />}
            onClick={() => setShowArchived(!showArchived)}
          >
            {showArchived ? t('formTemplates.attributes.hideArchived') : t('formTemplates.attributes.showArchived')}
          </Button>
        )}
      </Stack>
    </Stack>
  )
}

export default TableRowsEditor
