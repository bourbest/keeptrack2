import { Autocomplete, Stack, TextField, Typography } from '@mui/material'
import { useGetClients } from '@src/api/client-api'
import { useFieldError } from '@src/components/Form/useFieldError'
import { useDebouncedInput } from '@src/hooks/useDebouncedInput'
import type { Client } from '@src/types/client'
import { useState } from 'react'
import { useController, type Control, type FieldPathByValue, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useClientChoiceLabel } from '../useClientChoiceLabel'

const SEARCH_DELAY_MS = 300
const RESULT_COUNT = 10

interface ControlledClientSearchProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPathByValue<T, Client | null>
  label: string
  /** Shown but not selectable, with why (the file itself, a file already linked). */
  getDisabledReason: (client: Client) => string | null
}

const fullName = (client: Client) => `${client.values.firstName} ${client.values.lastName}`

/**
 * An active client file, searched by the server ("starts with" on the full name, the first ten). Each option shows what
 * tells two namesakes apart: type, phone, address or email.
 */
const ControlledClientSearch = <T extends FieldValues>({
  control,
  name,
  label,
  getDisabledReason,
}: ControlledClientSearchProps<T>) => {
  const { t } = useTranslation()
  const choiceLabel = useClientChoiceLabel()
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)
  const [search, setSearch] = useState('')
  const [input, setInput] = useDebouncedInput(search, setSearch, SEARCH_DELAY_MS)
  const { data: page, isFetching } = useGetClients({ search, isArchived: false }, { page: 1, pageSize: RESULT_COUNT })

  return (
    <Autocomplete<Client>
      options={page?.items ?? []}
      // The server filters.
      filterOptions={(options) => options}
      value={field.value}
      onChange={(_event, client) => field.onChange(client)}
      onBlur={field.onBlur}
      inputValue={input}
      onInputChange={(_event, value) => setInput(value)}
      getOptionLabel={fullName}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      getOptionDisabled={(client) => getDisabledReason(client) !== null}
      loading={isFetching}
      loadingText={t('clients.links.searching')}
      noOptionsText={t('clients.links.noResult')}
      renderOption={({ key, ...props }, client) => {
        const { clientTypeId, mainPhoneNumber, address, email } = client.values
        const place = address.civicNumber ? `${address.civicNumber} ${address.streetName} (${address.city})` : email
        const details = [choiceLabel('clientTypeId', clientTypeId), mainPhoneNumber.value, place].filter(Boolean)
        const disabledReason = getDisabledReason(client)
        return (
          <li key={key} {...props}>
            <Stack>
              <Typography>{fullName(client)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {disabledReason ?? details.join(' · ')}
              </Typography>
            </Stack>
          </li>
        )
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          inputRef={field.ref}
          label={label}
          required
          autoFocus
          error={!!error}
          helperText={error}
        />
      )}
    />
  )
}

export default ControlledClientSearch
