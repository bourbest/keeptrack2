import { Autocomplete, Chip, Stack, TextField, Typography } from '@mui/material'
import { useSearchClients } from '@src/api/client-api'
import { useFieldError } from '@src/components/Form/useFieldError'
import { useDebouncedInput } from '@src/hooks/useDebouncedInput'
import type { Client } from '@src/types/client'
import { useState } from 'react'
import { useController, type Control, type FieldPathByValue, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useClientChoiceLabel } from './useClientChoiceLabel'

const SEARCH_DELAY_MS = 300

interface ControlledClientSearchProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPathByValue<T, Client | null>
  label: string
  /** Shown but not selectable, with why (the file itself, a file already linked). */
  getDisabledReason?: (client: Client) => string | null
  /** Archived files too, marked as such (a file to block). Active files only by default. */
  includeArchived?: boolean
}

const fullName = (client: Client) => `${client.values.firstName} ${client.values.lastName}`

/**
 * A client file (active ones only unless `includeArchived`), searched by the server once something is typed ("starts with" on the full name, the first
 * ten). Each option shows what tells two namesakes apart: type, phone, address or email.
 */
const ControlledClientSearch = <T extends FieldValues>({
  control,
  name,
  label,
  getDisabledReason = () => null,
  includeArchived = false,
}: ControlledClientSearchProps<T>) => {
  const { t } = useTranslation()
  const choiceLabel = useClientChoiceLabel()
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)
  const [search, setSearch] = useState('')
  const [input, setInput] = useDebouncedInput(search, setSearch, SEARCH_DELAY_MS)
  const { data: page, isFetching } = useSearchClients(search, { includeArchived })

  return (
    <Autocomplete<Client>
      // Without a search, the previous results kept by `placeholderData` are not offered.
      options={search ? (page?.items ?? []) : []}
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
      // Also while the typed text waits for its search.
      loading={isFetching || input.trim() !== search.trim()}
      loadingText={t('clientSearch.searching')}
      noOptionsText={
        !input.trim()
          ? t('clientSearch.typeToSearch')
          : includeArchived
            ? t('clientSearch.noResultAny')
            : t('clientSearch.noResult')
      }
      renderOption={({ key, ...props }, client) => {
        const { clientTypeId, mainPhoneNumber, address, email } = client.values
        const place = address.civicNumber ? `${address.civicNumber} ${address.streetName} (${address.city})` : email
        const details = [choiceLabel('clientTypeId', clientTypeId), mainPhoneNumber.value, place].filter(Boolean)
        const disabledReason = getDisabledReason(client)
        return (
          <li key={key} {...props}>
            <Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography>{fullName(client)}</Typography>
                {client.isArchived && <Chip size="small" label={t('clientSearch.archived')} />}
              </Stack>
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
