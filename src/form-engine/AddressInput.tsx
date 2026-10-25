import { FormControl, FormLabel, Grid } from '@mui/material'
import ControlledTextField from '@src/components/Form/ControlledTextField'
import type { AddressField } from '@src/types/form-template'
import type { Control, FieldPath } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { TemplateFormValues } from './template-schema'
import { valuePath } from './template-fields'
import { useLabel } from './useLabel'

interface AddressInputProps {
  field: AddressField
  control: Control<TemplateFormValues>
}

/** Five parts, all required but the apartment when the field is; the postal code holds 7 characters. */
const AddressInput = ({ field, control }: AddressInputProps) => {
  const { t } = useTranslation()
  const label = useLabel()
  const part = (key: string) => `${valuePath(field)}.${key}` as FieldPath<TemplateFormValues>

  return (
    <FormControl component="fieldset" fullWidth>
      <FormLabel component="legend" sx={{ mb: 1 }}>
        {label(field.labels)}
      </FormLabel>
      <Grid container spacing={2}>
        <Grid size={{ xs: 4, sm: 2 }}>
          <ControlledTextField
            control={control}
            name={part('civicNumber')}
            label={t('formEngine.address.civicNumber')}
            required={field.required}
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 8, sm: 8 }}>
          <ControlledTextField
            control={control}
            name={part('streetName')}
            label={t('formEngine.address.streetName')}
            required={field.required}
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 4, sm: 2 }}>
          <ControlledTextField control={control} name={part('app')} label={t('formEngine.address.app')} fullWidth />
        </Grid>
        <Grid size={{ xs: 8, sm: 8 }}>
          <ControlledTextField
            control={control}
            name={part('city')}
            label={t('formEngine.address.city')}
            required={field.required}
            fullWidth
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <ControlledTextField
            control={control}
            name={part('postalCode')}
            label={t('formEngine.address.postalCode')}
            required={field.required}
            fullWidth
            slotProps={{ htmlInput: { maxLength: 7 } }}
          />
        </Grid>
      </Grid>
    </FormControl>
  )
}

export default AddressInput
