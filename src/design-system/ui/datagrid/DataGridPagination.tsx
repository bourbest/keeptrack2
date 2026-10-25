import { ActionMenuItem } from '../components/ActionMenuItem'
import { Card, Select, Stack } from '@mui/material'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { schemePalette } from '../theme/vars'
import { Caption } from '../typography'
import { DataGridPager } from './DataGridPager'
import type { PaginationParams } from './types'

interface DataGridPaginationProps {
  pagination: PaginationParams
  onPaginationChange: (next: PaginationParams) => void
  rowsLength: number
  loading: boolean
  canChangePageSize: boolean
  pageSizeOptions: number[]
  /** Card mode: the bar stands on the page rather than inside the table container. */
  standalone: boolean
  /** The grid's `square` — the container has no corners to match, so neither has the bar. */
  square: boolean
}

/**
 * Bottom toolbar surface: the range label (+ optional rows-per-page select) on
 * the left, the pager on the right.
 *
 * It is a `Card`, so it arrives with a border on all four sides, a radius and a
 * shadow — right when it stands on its own below a stack of cards, wrong inside
 * the table container, which already draws all three. There it keeps only the
 * top divider separating it from the body; anything else would sit a second
 * hairline directly on the container's own.
 */
const PaginationBar = styled(Card, {
  shouldForwardProp: (prop) => prop !== 'standalone' && prop !== 'squareBottom',
})<{ standalone?: boolean; squareBottom?: boolean }>(({ theme, standalone, squareBottom }) => ({
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  padding: theme.spacing(1.5, 2),
  ...(!standalone && {
    // Drop the Card's own frame — the container already draws a border, radius and
    // shadow, and a second hairline laid on its is what reads as a double border.
    border: 0,
    boxShadow: 'none',
    // The top edge is the one border that is genuinely the bar's: the divider
    // between the rows and the pager.
    borderTop: `1px solid ${schemePalette(theme).divider}`,
    // The container clips the bottom corners when it can; when a sticky header
    // forces the clip off, the bar is the table's bottom edge and draws its own.
    // A square grid has no corners to match, so the bar keeps none either.
    borderRadius: 0,
    ...(!squareBottom && {
      borderBottomLeftRadius: theme.shape.borderRadius,
      borderBottomRightRadius: theme.shape.borderRadius,
    }),
  }),
  [theme.breakpoints.down('sm')]: { flexDirection: 'column' },
}))

/**
 * Bottom toolbar. We never have a row total — only `{ offset, limit }` and the
 * current page's `rowsLength` — so the label is just the visible `from`–`to`
 * range and the pager is Previous · current-page · Next.
 */
export const DataGridPagination = ({
  pagination,
  onPaginationChange,
  rowsLength,
  loading,
  canChangePageSize,
  pageSizeOptions,
  standalone,
  square,
}: DataGridPaginationProps) => {
  const { t } = useTranslation('global')
  const { offset, limit } = pagination

  const from = offset + 1
  const to = offset + rowsLength
  const currentPage = Math.floor(offset / limit) + 1

  return (
    <PaginationBar square standalone={standalone} squareBottom={square}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        {canChangePageSize && (
          <Stack direction="row" alignItems="center" spacing={1}>
            <Caption>{t('dataGrid.rowsPerPage')}</Caption>
            <Select
              size="small"
              value={limit}
              onChange={(e) => onPaginationChange({ offset: 0, limit: Number(e.target.value) })}
              inputProps={{ 'aria-label': t('dataGrid.rowsPerPage') }}
            >
              {pageSizeOptions.map((opt) => (
                <ActionMenuItem key={opt} value={opt}>
                  {opt}
                </ActionMenuItem>
              ))}
            </Select>
          </Stack>
        )}
        {rowsLength > 0 && <Caption aria-live="polite">{t('dataGrid.range', { from, to })}</Caption>}
      </Stack>

      <DataGridPager
        currentPage={currentPage}
        prevDisabled={offset === 0}
        nextDisabled={loading || rowsLength < limit}
        onGoToPage={(page) => onPaginationChange({ offset: (page - 1) * limit, limit })}
      />
    </PaginationBar>
  )
}
