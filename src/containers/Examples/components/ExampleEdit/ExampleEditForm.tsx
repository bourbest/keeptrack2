import {
  ActionMenuItem,
  ControlledPhoneField,
  ControlledPostalCodeField,
  ControlledSelect,
  ControlledTextField,
  FieldsetCard,
  FormContainer,
} from '@ds/ui'
import { Stack } from '@mui/material'
import { useUpdateExample } from '@src/api/example-api'
import { EProvince, type Example } from '@src/types/example'
import { IdCard, MapPin } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { exampleSchema } from './example-schema'

interface Props {
  example: Example
}

const ExampleEditForm = ({ example }: Props) => {
  const { t } = useTranslation()
  const { mutateAsync: updateExample } = useUpdateExample()

  return (
    <FormContainer
      mode="edit"
      useFormSetup={() => ({ schema: exampleSchema, defaultValues: example })}
      onSubmit={(values) => updateExample({ ...example, ...values })}
      successMessage={(saved) => t('example.saved', { name: `${saved.firstName} ${saved.lastName}` })}
      pageActions
    >
      {({ control }) => (
        <Stack spacing={3}>
          <FieldsetCard icon={IdCard} title={t('example.sections.identity')}>
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <ControlledTextField control={control} name="firstName" label={t('example.fields.firstName')} />
                <ControlledTextField control={control} name="lastName" label={t('example.fields.lastName')} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <ControlledTextField control={control} name="email" label={t('example.fields.email')} />
                <ControlledPhoneField control={control} name="phone" label={t('example.fields.phone')} />
              </Stack>
            </Stack>
          </FieldsetCard>
          <FieldsetCard icon={MapPin} title={t('example.sections.contact')}>
            <Stack spacing={2}>
              <ControlledTextField control={control} name="address" label={t('example.fields.address')} />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <ControlledTextField control={control} name="city" label={t('example.fields.city')} />
                <ControlledSelect
                  control={control}
                  name="province"
                  label={t('example.fields.province')}
                  options={Object.values(EProvince).map((province) => (
                    <ActionMenuItem key={province} value={province}>
                      {t(`provinces.${province}`)}
                    </ActionMenuItem>
                  ))}
                />
                <ControlledPostalCodeField control={control} name="postalCode" label={t('example.fields.postalCode')} />
              </Stack>
            </Stack>
          </FieldsetCard>
        </Stack>
      )}
    </FormContainer>
  )
}

export default ExampleEditForm
