import { Typography } from '@mui/material'
import type { Client } from '@src/types/client'
import { useWatch, type Control, type FieldPathByValue, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

/** Under the client chosen for a quick entry: their address, which tells two namesakes apart. */
const SelectedClientAddress = <T extends FieldValues>({
  control,
  name,
}: {
  control: Control<T>
  name: FieldPathByValue<T, Client | null>
}) => {
  const { t } = useTranslation()
  const client = useWatch({ control, name }) as Client | null
  if (!client) return null

  const { civicNumber, streetName, app, city, postalCode } = client.values.address
  const street = [civicNumber, streetName].filter(Boolean).join(' ')
  const lines = [
    [street, app && t('formEngine.address.appShort', { app })].filter(Boolean).join(', '),
    [city, postalCode].filter(Boolean).join(' '),
  ].filter(Boolean)

  return (
    <Typography variant="body2" color="text.secondary">
      {lines.length > 0 ? lines.join(' · ') : t('documents.noAddress')}
    </Typography>
  )
}

export default SelectedClientAddress
