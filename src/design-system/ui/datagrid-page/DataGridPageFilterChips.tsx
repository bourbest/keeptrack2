import type { AnyObjectSchema } from '@ds/core/yup'
import { Box, Chip, Stack } from '@mui/material'
import { X } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import Icon from '../components/Icon'
import { valuesEqual, type FiltersUpdater } from '../filters'

export interface DataGridPageFilterChipsProps {
  /** Dialog-managed schema field names (search and tab excluded). */
  dialogFields: string[]
  /** Current filter values. */
  filters: Record<string, unknown>
  /** Schema defaults — the value each chip is removed back to. */
  defaults: Record<string, unknown>
  /** The filter schema, read for per-field `.label()` fallbacks. */
  schema: AnyObjectSchema
  /** Per-field chip content formatters. */
  renderChip?: Record<string, (value: unknown) => ReactNode>
  /** Commit a filter change to the URL. */
  setFilters: (updater: FiltersUpdater<Record<string, unknown>>) => void
}

const formatValue = (v: unknown): string => {
  if (Array.isArray(v)) return v.map((x) => String(x)).join(', ')
  if (v instanceof Date) return v.toISOString()
  return String(v)
}

const fieldLabel = (schema: AnyObjectSchema, field: string): string => {
  const fieldSchema = (schema.fields as Record<string, { spec?: { label?: string } }>)[field]
  return fieldSchema?.spec?.label ?? field
}

/**
 * The active-filter chip row: one removable chip per active dialog-managed
 * field, plus a "Clear all" affordance when two or more chips are present.
 * Wrapper-owned chrome — consumers shape only the chip *content* via
 * `renderChip`. Renders `null` when no chip is visible.
 */
export const DataGridPageFilterChips = ({
  dialogFields,
  filters,
  defaults,
  schema,
  renderChip,
  setFilters,
}: DataGridPageFilterChipsProps) => {
  const { t } = useTranslation('global')

  // Resolve each ACTIVE field's chip content — a field at its schema default is
  // not a filter and gets no chip. A `renderChip` returning null/undefined then
  // further suppresses an active field's chip (it still counts toward the badge).
  const chips = useMemo(() => {
    return dialogFields
      .filter((field) => !valuesEqual(filters[field], defaults[field]))
      .map((field) => {
        const value = filters[field]
        const custom = renderChip?.[field]
        const content: ReactNode = custom ? custom(value) : `${fieldLabel(schema, field)}: ${formatValue(value)}`
        const ariaText = typeof content === 'string' ? content : fieldLabel(schema, field)
        return { field, content, ariaText }
      })
      .filter((c) => c.content !== null && c.content !== undefined)
  }, [dialogFields, filters, defaults, renderChip, schema])

  if (chips.length === 0) return null

  const clearAll = () => {
    setFilters(() => Object.fromEntries(dialogFields.map((f) => [f, defaults[f]])))
  }

  return (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ rowGap: 1 }}>
      {chips.map(({ field, content, ariaText }) => (
        <Chip
          key={field}
          label={content}
          size="small"
          onDelete={() => setFilters({ [field]: defaults[field] })}
          deleteIcon={
            <Box
              component="span"
              role="button"
              aria-label={t('dataGridPage.removeFilter', { label: ariaText })}
              sx={{ display: 'inline-flex' }}
            >
              <Icon icon={X} size="sm" />
            </Box>
          }
        />
      ))}
      {chips.length >= 2 && (
        <ActionButton size="small" tone="destructive" onClick={clearAll}>
          {t('dataGridPage.clearFilters')}
        </ActionButton>
      )}
    </Stack>
  )
}
