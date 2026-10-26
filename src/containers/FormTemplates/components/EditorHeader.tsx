import { Box, Button, Tab, Tabs } from '@mui/material'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import { ArrowLeft, CircleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { hasPropertyErrors, nodeIdsInError } from '../template-editor-schema'
import type { EditorForm, EditorTab } from './FormTemplateEditor-hooks'

interface EditorHeaderProps {
  form: EditorForm
  tab: EditorTab
  onTabChange: (tab: EditorTab) => void
  backPath: string
  backState: unknown
}

/** Back, the template's name (the page title), Save, and the tabs; a tab holding an error is marked. */
const EditorHeader = ({ form, tab, onTabChange, backPath, backState }: EditorHeaderProps) => {
  const { t } = useTranslation()
  const { errors, isSubmitting } = form.formState
  const fieldsInError = nodeIdsInError(errors, form.getValues('grids')).size > 0
  const errorIcon = <CircleAlert size={16} aria-label={t('formTemplates.editor.tabHasErrors')} />

  return (
    <Box sx={{ mb: 2 }}>
      {/* Back and Save above the name on a phone, around it otherwise. */}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          mb: 1,
          gridTemplateColumns: { xs: '1fr auto', sm: 'auto 1fr auto' },
          gridTemplateAreas: { xs: '"back save" "name name"', sm: '"back name save"' },
        }}
      >
        <Button
          href={backPath}
          state={backState}
          startIcon={<ArrowLeft size={18} />}
          sx={{ gridArea: 'back', justifySelf: 'start', mt: { sm: 1 } }}
        >
          {t('common.back')}
        </Button>
        <ControlledTextField
          control={form.control}
          name="name"
          label={t('formTemplates.editor.name')}
          required
          fullWidth
          sx={{ gridArea: 'name' }}
          slotProps={{ htmlInput: { sx: { typography: 'h2' } } }}
        />
        <Button type="submit" variant="contained" loading={isSubmitting} sx={{ gridArea: 'save', mt: { sm: 1 } }}>
          {t('common.save')}
        </Button>
      </Box>
      <Tabs
        value={tab}
        onChange={(_event, next: EditorTab) => onTabChange(next)}
        variant="scrollable"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab
          value="fields"
          label={t('formTemplates.editor.tabs.fields')}
          icon={fieldsInError ? errorIcon : undefined}
          iconPosition="end"
          sx={{ minHeight: 48, color: fieldsInError ? 'error.main' : undefined }}
        />
        <Tab
          value="properties"
          label={t('formTemplates.editor.tabs.properties')}
          icon={hasPropertyErrors(errors) ? errorIcon : undefined}
          iconPosition="end"
          sx={{ minHeight: 48, color: hasPropertyErrors(errors) ? 'error.main' : undefined }}
        />
        <Tab value="preview" label={t('formTemplates.editor.tabs.preview')} sx={{ minHeight: 48 }} />
      </Tabs>
    </Box>
  )
}

export default EditorHeader
