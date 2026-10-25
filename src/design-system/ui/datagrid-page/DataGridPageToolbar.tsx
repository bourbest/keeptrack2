import { Badge, Box, IconButton, InputAdornment, Stack, TextField, Tooltip, useMediaQuery } from '@mui/material'
import { Funnel, Search, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import Icon from '../components/Icon'
import { ICON_SIZE_FOR_CONTROL } from '../theme/controlSizes'

const SEARCH_DEBOUNCE_MS = 400
// The search input matches a `large` button; its glyphs use the matching inline size.
const SEARCH_ICON_SIZE = ICON_SIZE_FOR_CONTROL.large

export interface DataGridPageToolbarProps {
  /** Whether the search input is rendered. */
  hasSearch: boolean
  /** Current committed search value from the URL. */
  searchValue: string
  /** Commit a search value to the URL (already past debounce). */
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  /** Whether the Filters button is rendered (a `filterForm` is configured). */
  showFilters: boolean
  /** Count of active dialog-managed filters — drives the badge (hidden at 0). */
  activeFilterCount: number
  /** Open the filters — receives the Filters button element so a docked popover can anchor to it. */
  onOpenFilters: (anchorEl: HTMLElement) => void
  /** Free-form action buttons anchored to the toolbar's right. */
  actions?: ReactNode
}

/**
 * The toolbar row: a debounced search input + a Filters button with an
 * active-count badge on the left, free-form `actions` on the right. Returns
 * `null` (no row) when there is no search, no filter dialog, and no actions.
 */
export const DataGridPageToolbar = ({
  hasSearch,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  showFilters,
  activeFilterCount,
  onOpenFilters,
  actions,
}: DataGridPageToolbarProps) => {
  const { t } = useTranslation('global')
  const placeholder = searchPlaceholder ?? t('dataGridPage.searchPlaceholder')
  // Below `sm` the Filters button collapses to an icon button and the actions
  // wrap onto their own line beneath the search + Filters row.
  const compact = useMediaQuery((theme) => theme.breakpoints.down('sm'))

  // Local echo of the search text so typing shows instantly; the committed write
  // back to URL state is debounced. The URL stays the source of truth — the effect
  // below re-adopts it (and drops any pending write) when it changes from the
  // outside (back button, preference restore, the filter dialog's Clear). A plain
  // `TextField` on local state keeps this out of react-hook-form, so nothing here
  // needs a form.
  const [search, setSearch] = useState(searchValue)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setSearch(searchValue)
  }, [searchValue])

  // Cancel any pending debounced write on unmount.
  useEffect(() => () => clearTimeout(debounceRef.current), [])

  const handleSearchChange = (value: string) => {
    setSearch(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => onSearchChange(value), SEARCH_DEBOUNCE_MS)
  }

  const handleSearchClear = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setSearch('')
    onSearchChange('') // clearing is immediate, never debounced
  }

  if (!hasSearch && !showFilters && !actions) return null

  const filtersLabel = t('dataGridPage.filters')

  return (
    <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap sx={{ rowGap: 1.5 }}>
      {hasSearch && (
        <TextField
          size="large"
          placeholder={placeholder}
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          sx={{ width: 280, maxWidth: '100%' }}
          slotProps={{
            htmlInput: { 'aria-label': placeholder },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Icon icon={Search} size={SEARCH_ICON_SIZE} />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton edge="end" size="large" aria-label={t('field.clear')} onClick={handleSearchClear}>
                    <Icon icon={X} size={SEARCH_ICON_SIZE} />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
      )}

      {showFilters && (
        <Badge
          color="primary"
          badgeContent={activeFilterCount}
          aria-label={
            activeFilterCount > 0 ? t('dataGridPage.activeFilterCount', { count: activeFilterCount }) : undefined
          }
        >
          {compact ? (
            <Tooltip title={filtersLabel}>
              <IconButton
                size="large"
                color="primary"
                aria-label={filtersLabel}
                onClick={(e) => onOpenFilters(e.currentTarget)}
              >
                <Icon icon={Funnel} />
              </IconButton>
            </Tooltip>
          ) : (
            <ActionButton size="large" startIcon={Funnel} onClick={(e) => onOpenFilters(e.currentTarget)}>
              {filtersLabel}
            </ActionButton>
          )}
        </Badge>
      )}

      {actions && (
        // Desktop: pushed to the right end of the same row (`ml: auto`). Mobile:
        // full-width so it wraps onto its own line beneath search + Filters.
        <Box
          sx={{
            ml: { sm: 'auto' },
            width: { xs: '100%', sm: 'auto' },
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            flexWrap: 'wrap',
          }}
        >
          {actions}
        </Box>
      )}
    </Stack>
  )
}
