import { Checkbox, ListItemIcon, ListItemText, Menu } from '@mui/material'
import { Columns3 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ActionMenuItem } from '../components/ActionMenuItem'
import Icon from '../components/Icon'
import TooltipIconButton from '../components/TooltipIconButton'
import { useMenu } from '../menu'
import { resolveColumnType } from './columnTypes'
import type { ColumnDef, ColumnVisibilityModel } from './types'

export interface DataGridColumnControlProps<TRow> {
  /** Every declared column, hidden ones included — not the resolved visible set. */
  columns: ColumnDef<TRow>[]
  visibilityModel?: ColumnVisibilityModel
  onVisibilityModelChange: (model: ColumnVisibilityModel) => void
}

/**
 * A column can be toggled unless it is an action column (nothing to read in it)
 * or the author opted it out. `hideable` defaults to true.
 */
const isListable = <TRow,>(column: ColumnDef<TRow>): boolean =>
  resolveColumnType(column.type) !== 'action' && column.hideable !== false

/**
 * The column-visibility control: an icon button opening a checkbox per
 * toggleable column. Renders nothing when no column is toggleable.
 *
 * Presets — one switch flipping a group of related columns at once — are a
 * consumer concern and belong in the toolbar slot: they encode which columns
 * belong together, which only the consumer knows.
 */
export const DataGridColumnControl = <TRow,>({
  columns,
  visibilityModel,
  onVisibilityModelChange,
}: DataGridColumnControlProps<TRow>) => {
  const { t } = useTranslation('global')
  const [buttonProps, menuProps] = useMenu()

  const listable = columns.filter(isListable)
  if (listable.length === 0) return null

  const toggle = (name: string, visible: boolean) => {
    onVisibilityModelChange({ ...visibilityModel, [name]: visible })
  }

  return (
    <>
      <TooltipIconButton {...buttonProps} title={t('dataGrid.columns')} aria-label={t('dataGrid.showColumns')}>
        <Icon icon={Columns3} />
      </TooltipIconButton>
      <Menu {...menuProps}>
        {listable.map((column) => {
          // Missing entries read as visible, matching the visibility model.
          const visible = visibilityModel?.[column.name] !== false
          return (
            <ActionMenuItem
              key={column.name}
              // The row is the control, so it carries the role and state; the
              // checkbox is the visual and stays out of the tab order.
              role="menuitemcheckbox"
              aria-checked={visible}
              onClick={() => toggle(column.name, !visible)}
            >
              <ListItemIcon>
                <Checkbox checked={visible} slotProps={{ input: { tabIndex: -1, 'aria-hidden': true } }} />
              </ListItemIcon>
              <ListItemText primary={column.header ?? column.name} />
            </ActionMenuItem>
          )
        })}
      </Menu>
    </>
  )
}
