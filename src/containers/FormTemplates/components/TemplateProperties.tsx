import { Alert, Stack, Typography } from '@mui/material'
import ControlledCheckbox from '@src/components/Form/ControlledCheckbox'
import ControlledRadioGroup from '@src/components/Form/ControlledRadioGroup'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import FieldGrid from '@src/components/Form/FieldGrid'
import FormSection from '@src/components/Form/FormSection'
import { useTranslation } from 'react-i18next'
import type { EditorForm } from './FormTemplateEditor-hooks'

interface TemplatePropertiesProps {
  form: EditorForm
  /** The client file and the evolution note: their link, drafts and document date stay as they are. */
  isSystem: boolean
}

/** How the template's documents behave: client link, drafts, document date and its labels. */
const TemplateProperties = ({ form, isSystem }: TemplatePropertiesProps) => {
  const { t } = useTranslation()
  const { control } = form

  return (
    <FormSection maxWidth={720}>
      <Stack spacing={3}>
        {isSystem && <Alert severity="info">{t('formTemplates.properties.systemLocked')}</Alert>}
        <ControlledRadioGroup
          control={control}
          name="clientLink"
          label={t('formTemplates.properties.clientLink')}
          disabled={isSystem}
          options={[
            { value: 'none', label: t('enum.clientLink.none') },
            { value: 'mandatory', label: t('enum.clientLink.mandatory') },
          ]}
        />
        <ControlledCheckbox
          control={control}
          name="usesDraft"
          label={t('formTemplates.properties.usesDraft')}
          helperText={t('formTemplates.properties.usesDraftHelp')}
          disabled={isSystem}
        />
        <ControlledRadioGroup
          control={control}
          name="documentDate"
          label={t('formTemplates.properties.documentDate')}
          disabled={isSystem}
          options={[
            { value: 'creation', label: t('enum.documentDate.creation') },
            { value: 'entered', label: t('enum.documentDate.entered') },
          ]}
        />
        <Stack spacing={1.5}>
          <Typography variant="subtitle2">{t('formTemplates.properties.documentDateLabels')}</Typography>
          <FieldGrid>
            <ControlledTextField
              control={control}
              name="documentDateLabels.fr"
              label={t('formTemplates.attributes.labelFr')}
              required
            />
            <ControlledTextField
              control={control}
              name="documentDateLabels.en"
              label={t('formTemplates.attributes.labelEn')}
              required
            />
          </FieldGrid>
        </Stack>
      </Stack>
    </FormSection>
  )
}

export default TemplateProperties
