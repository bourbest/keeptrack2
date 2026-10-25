import { Grid, Skeleton } from '@mui/material'
import { useGetFormShortcuts, useSaveFormShortcut } from '@src/api/form-shortcut-api'
import { useGetFormTemplates } from '@src/api/form-template-api'
import ErrorAlert from '@src/components/Error/ErrorAlert'
import ControlledSelect from '@src/components/Form/ControlledSelect'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FormContainer from '@src/components/Form/FormContainer'
import type { FormShortcut } from '@src/types/form-shortcut'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { getShortcutTemplates } from '../form-shortcut-content'
import { formShortcutPaths } from '../form-shortcut-paths'
import { formShortcutSchema } from './form-shortcut-schema'

/** A shortcut's template and its labels; the save and Cancel go back to the list. */
const FormShortcutForm = ({ shortcut }: { shortcut?: FormShortcut }) => {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  // Archived ones included: the edited shortcut's template may have been archived since.
  const templatesQuery = useGetFormTemplates({ includeArchived: true })
  const shortcutsQuery = useGetFormShortcuts()
  const { mutateAsync: saveShortcut } = useSaveFormShortcut()
  const backToList = () => navigate(formShortcutPaths.list())

  const error = templatesQuery.error ?? shortcutsQuery.error
  if (error) {
    return (
      <ErrorAlert
        error={error}
        onRetry={() => void (templatesQuery.error ? templatesQuery.refetch() : shortcutsQuery.refetch())}
      />
    )
  }
  if (!templatesQuery.data || !shortcutsQuery.data) return <Skeleton variant="rounded" height={240} />

  const templateOptions = getShortcutTemplates(
    templatesQuery.data,
    shortcutsQuery.data,
    shortcut,
    i18n.resolvedLanguage ?? 'fr',
  ).map((template) => ({ value: template.id, label: template.name }))

  return (
    <FormContainer
      schema={formShortcutSchema}
      defaultValues={shortcut && { formTemplateId: shortcut.formTemplateId, labels: shortcut.labels }}
      confirmLeave
      onCancel={() => void backToList()}
      onSubmit={async ({ formTemplateId, labels }) => {
        await saveShortcut(
          shortcut ? { ...shortcut, formTemplateId, labels } : { formTemplateId, labels, isArchived: false },
        )
        await backToList()
      }}
    >
      {({ control }) => (
        <Grid container spacing={2}>
          <Grid size={12}>
            <ControlledSelect
              control={control}
              name="formTemplateId"
              label={t('formShortcuts.template')}
              options={templateOptions}
              required
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <ControlledTextField control={control} name="labels.fr" label={t('formShortcuts.labelFr')} required />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <ControlledTextField control={control} name="labels.en" label={t('formShortcuts.labelEn')} required />
          </Grid>
        </Grid>
      )}
    </FormContainer>
  )
}

export default FormShortcutForm
