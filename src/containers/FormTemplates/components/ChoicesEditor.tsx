import { Box, Button, FormHelperText, Stack, Typography } from '@mui/material'
import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import type { Choice } from '@src/types/form-template'
import { Eye, EyeOff, Plus } from 'lucide-react'
import { useState } from 'react'
import { useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { newChoice } from '../template-editor'
import { editorPath } from '../template-editor-schema'
import type { EditorForm } from './FormTemplateEditor-hooks'
import { useArrayError } from './useArrayError'

interface ChoicesEditorProps {
  form: EditorForm
  /** The field's path (`grids.0.fields.2`). */
  path: string
  /** A system field's choices: labels editable, never archived nor added. */
  locked: boolean
}

/** A choice list's labels and archived flags; choices are never deleted nor reordered (documents keep their ids). */
const ChoicesEditor = ({ form, path, locked }: ChoicesEditorProps) => {
  const { t } = useTranslation()
  const name = `${path}.choices`
  const choices = useWatch({ control: form.control, name: editorPath(name) }) as Choice[]
  const [showArchived, setShowArchived] = useState(false)
  const listError = useArrayError(form, name)
  const hasArchived = choices.some((choice) => choice.isArchived)

  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle2">{t('formTemplates.attributes.choices')}</Typography>
      {choices.map(
        (choice, index) =>
          (showArchived || !choice.isArchived) && (
            <Box
              key={choice.id}
              role="group"
              aria-label={t('formTemplates.attributes.choice', { number: index + 1 })}
              sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
            >
              <Stack spacing={1.5}>
                <ControlledTextField
                  control={form.control}
                  name={editorPath(`${name}.${index}.labels.fr`)}
                  label={t('formTemplates.attributes.labelFr')}
                  required
                  size="small"
                />
                <ControlledTextField
                  control={form.control}
                  name={editorPath(`${name}.${index}.labels.en`)}
                  label={t('formTemplates.attributes.labelEn')}
                  required
                  size="small"
                />
                {!locked && (
                  <ControlledCheckbox
                    control={form.control}
                    name={editorPath(`${name}.${index}.isArchived`)}
                    label={t('formTemplates.attributes.archived')}
                  />
                )}
              </Stack>
            </Box>
          ),
      )}
      {listError && <FormHelperText error>{listError}</FormHelperText>}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
        {!locked && (
          <Button
            size="small"
            startIcon={<Plus size={16} />}
            onClick={() => form.setValue(editorPath(name), [...choices, newChoice(choices)], { shouldDirty: true })}
          >
            {t('formTemplates.attributes.addChoice')}
          </Button>
        )}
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

export default ChoicesEditor
