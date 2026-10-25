import { Link } from '@mui/material'
import { memo } from 'react'
import { FieldValue } from '../../typography'
import type { ColumnDefByType } from '../types'
import type { TypeCellProps } from './cellHelpers'

/**
 * Reference / identifier cell. Renders as a `<Link>` when the column declares
 * an `href` (the theme `<Link>` proxies to react-router-dom); otherwise as
 * plain text. The grid stops click propagation on the link so it never toggles
 * row selection.
 *
 * The identifier is the row's primary handle, so it reads at the value (`body1`)
 * size rather than the small default cell font — matching the title column and the
 * mockup's larger ID link.
 */
const ReferenceCellImpl = <TRow,>({
  value,
  formatted,
  row,
  column,
}: TypeCellProps<TRow, ColumnDefByType<TRow>['reference']>) => {
  const text = formatted ?? String(value)
  if (!column.href) return <FieldValue>{text}</FieldValue>
  return (
    <Link
      variant="body1"
      href={column.href(row)}
      target={column.target ?? '_self'}
      onClick={(e) => e.stopPropagation()}
    >
      {text}
    </Link>
  )
}

export const ReferenceCell = memo(ReferenceCellImpl) as typeof ReferenceCellImpl
