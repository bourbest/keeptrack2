import { Box, Stack, styled } from '@mui/material'
import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import { schemePalette } from '../theme/vars'
import { Caption } from '../typography'
import { DataGridColumnControl } from './DataGridColumnControl'
import type { ColumnDef, ColumnVisibilityModel } from './types'

/**
 * The toolbar band, above the header row: the controls that describe *how the rows
 * are shown*. On a sticky grid it sticks to the **page**, below the app's fixed
 * chrome and above the header row — one layer over the header cells, so a header
 * scrolling up never paints over it, and still below `appBar`.
 */
const ToolbarBand = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'stickyTop',
})<{ stickyTop?: string }>(({ theme, stickyTop }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(1.5),
  flexWrap: 'wrap',
  padding: theme.spacing(1, 2),
  backgroundColor: schemePalette(theme).background.paper,
  borderBottom: `1px solid ${schemePalette(theme).divider}`,
  flexShrink: 0,
  ...(stickyTop !== undefined && {
    position: 'sticky',
    top: stickyTop,
    zIndex: theme.zIndex.appBar - 1,
  }),
}))

export interface DataGridToolbarProps<TRow> {
  /** Multi-select mode: render the select-all / clear zone. */
  showSelection: boolean
  /** True once any selectable row is selected — flips the button to "clear". */
  someSelected: boolean
  selectedCount: number
  selectAllDisabled: boolean
  onSelectAllToggle: () => void

  /** Free-form consumer content, between the selection zone and the grid controls. */
  toolbar?: ReactNode

  /** Every declared column, for the visibility control. */
  columns: ColumnDef<TRow>[]
  showColumnControl: boolean
  visibilityModel?: ColumnVisibilityModel
  onVisibilityModelChange?: (model: ColumnVisibilityModel) => void

  /** Where the band comes to rest when the grid is sticky; absent, it scrolls with the page. */
  stickyTop?: string
  /** The band's root, measured by the grid to stack the header row below it. */
  rootRef?: Ref<HTMLDivElement>
}

/**
 * Grid chrome: selection status at the start, the consumer's `toolbar` in the
 * middle, grid-owned controls at the end.
 *
 * This is deliberately separate from the page toolbar above the grid. Page
 * chrome (search, filters, tabs, page actions) describes *which rows exist* and
 * scrolls away; grid chrome describes *how the rows are shown* and has to stay
 * on screen while the body scrolls.
 */
export const DataGridToolbar = <TRow,>({
  showSelection,
  someSelected,
  selectedCount,
  selectAllDisabled,
  onSelectAllToggle,
  toolbar,
  columns,
  showColumnControl,
  visibilityModel,
  onVisibilityModelChange,
  stickyTop,
  rootRef,
}: DataGridToolbarProps<TRow>) => {
  const { t } = useTranslation('global')

  return (
    <ToolbarBand ref={rootRef} stickyTop={stickyTop} role="toolbar" aria-label={t('dataGrid.toolbar')}>
      {showSelection && (
        <Stack direction="row" alignItems="center" spacing={1.5}>
          {/* With no checkbox column this is the only way to select or clear
              everything, so it is not suppressible — pass `selectable={false}`. */}
          <ActionButton size="small" onClick={onSelectAllToggle} disabled={selectAllDisabled}>
            {someSelected ? t('dataGrid.clearSelection') : t('dataGrid.selectAll')}
          </ActionButton>
          {selectedCount > 0 && <Caption>{t('dataGrid.selectedCount', { count: selectedCount })}</Caption>}
        </Stack>
      )}

      {toolbar}

      {showColumnControl && onVisibilityModelChange && (
        <Box sx={{ ml: 'auto' }}>
          <DataGridColumnControl
            columns={columns}
            visibilityModel={visibilityModel}
            onVisibilityModelChange={onVisibilityModelChange}
          />
        </Box>
      )}
    </ToolbarBand>
  )
}
