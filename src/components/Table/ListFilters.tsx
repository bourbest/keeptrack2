import { IconButton, InputAdornment, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import { Search, X } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

interface ListFiltersProps {
  search: string
  onSearchChange: (search: string) => void
  /** Placeholder and accessible name of the search field. */
  searchLabel: string
  archived: boolean
  onArchivedChange: (archived: boolean) => void
  /** Accessible name of the active / archived toggle ("Files shown"). */
  viewLabel: string
}

/** Above a list: a search field, cleared by its button (focus kept), and the active / archived toggle. */
const ListFilters = ({
  search,
  onSearchChange,
  searchLabel,
  archived,
  onArchivedChange,
  viewLabel,
}: ListFiltersProps) => {
  const { t } = useTranslation()
  const searchRef = useRef<HTMLInputElement>(null)

  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
      <TextField
        inputRef={searchRef}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={searchLabel}
        slotProps={{
          htmlInput: { 'aria-label': searchLabel },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search />
              </InputAdornment>
            ),
            endAdornment: search && (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  aria-label={t('common.clearSearch')}
                  onClick={() => {
                    onSearchChange('')
                    searchRef.current?.focus()
                  }}
                >
                  <X />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        sx={{ maxWidth: { sm: 360 } }}
      />
      <ToggleButtonGroup
        exclusive
        size="small"
        value={archived}
        onChange={(_event, value: boolean | null) => value !== null && onArchivedChange(value)}
        aria-label={viewLabel}
      >
        <ToggleButton value={false}>{t('common.activeView')}</ToggleButton>
        <ToggleButton value={true}>{t('common.archivedView')}</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  )
}

export default ListFilters
