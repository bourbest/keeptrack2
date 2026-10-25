import { memo } from 'react'
import { Caption, StrongValue } from '../../typography'
import type { ColumnDefByType } from '../types'
import { isEmptyValue, type TypeCellProps } from './cellHelpers'

/**
 * Two-line cell: bold title over a muted subtitle. The subtitle comes from
 * `subtitle` (row field) or `getSubtitle` (computed), with an optional static
 * prefix. An empty subtitle is omitted unless `subtitleEmptyPlaceholder` is set.
 */
const TitleSubtitleCellImpl = <TRow,>({
  value,
  formatted,
  row,
  column,
}: TypeCellProps<TRow, ColumnDefByType<TRow>['titleSubtitle']>) => {
  const subtitleValue =
    typeof column.getSubtitle === 'function'
      ? column.getSubtitle(row)
      : (row as Record<string, unknown>)[column.subtitle]

  const subtitleEmpty = isEmptyValue(subtitleValue)
  const showSubtitle = !subtitleEmpty || column.subtitleEmptyPlaceholder != null

  return (
    <div>
      <div>
        <StrongValue>{formatted ?? String(value)}</StrongValue>
      </div>
      {showSubtitle && (
        <div>
          <Caption>
            {column.subtitlePrefix ?? ''}
            {subtitleEmpty ? column.subtitleEmptyPlaceholder : String(subtitleValue)}
          </Caption>
        </div>
      )}
    </div>
  )
}

export const TitleSubtitleCell = memo(TitleSubtitleCellImpl) as typeof TitleSubtitleCellImpl
