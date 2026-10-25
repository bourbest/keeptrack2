import { Box, Card, CardContent, Divider, Skeleton, Stack, TableCell, TableRow } from '@mui/material'
import { memo } from 'react'
import { DEFAULT_COLUMN_GAP, ROW_GAP } from '../field-grid/FieldGrid'
import { ToggleCell } from './styled'
import { DENSE_ROW_HEIGHT, ROW_HEIGHT, type ResolvedColumn } from './useGridColumns'

interface SkeletonRowProps<TRow> {
  columns: ResolvedColumn<TRow>[]
  dense: boolean
  detailColumn: boolean
  selectionColumn: boolean
}

const SkeletonRowImpl = <TRow,>({ columns, dense, detailColumn, selectionColumn }: SkeletonRowProps<TRow>) => (
  <TableRow sx={{ height: dense ? DENSE_ROW_HEIGHT : ROW_HEIGHT }}>
    {selectionColumn && <ToggleCell dense={dense} />}
    {detailColumn && <ToggleCell dense={dense} />}
    {columns.map((r) => (
      <TableCell
        key={r.column.name}
        sx={{ textAlign: r.isAction ? 'right' : r.align, ...(dense && { py: 0.75, px: 1 }) }}
      >
        {r.isAction ? (
          <Skeleton variant="rectangular" width={24} height={24} sx={{ ml: 'auto' }} />
        ) : (
          <Skeleton variant="text" />
        )}
      </TableCell>
    ))}
  </TableRow>
)

const SkeletonRow = memo(SkeletonRowImpl) as typeof SkeletonRowImpl

interface DataGridSkeletonProps<TRow> {
  columns: ResolvedColumn<TRow>[]
  rowCount: number
  dense: boolean
  detailColumn: boolean
  selectionColumn: boolean
}

/** Skeleton body: `rowCount` reused rows so the grid never changes height. */
export const DataGridSkeleton = <TRow,>({
  columns,
  rowCount,
  dense,
  detailColumn,
  selectionColumn,
}: DataGridSkeletonProps<TRow>) => (
  <>
    {Array.from({ length: rowCount }, (_, i) => (
      <SkeletonRow
        key={i}
        columns={columns}
        dense={dense}
        detailColumn={detailColumn}
        selectionColumn={selectionColumn}
      />
    ))}
  </>
)

// The common card: reference over title, the divider, then two rows of label/value pairs.
const CardSkeletonImpl = () => (
  <Card>
    <CardContent>
      <Stack spacing={1.5}>
        <Stack spacing={0.5}>
          <Skeleton variant="text" width="25%" />
          <Skeleton variant="text" width="55%" />
        </Stack>
        <Divider />
        {/* The content grid's own gaps, so the placeholder fields sit where the real ones land. */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            columnGap: DEFAULT_COLUMN_GAP,
            rowGap: ROW_GAP,
          }}
        >
          {Array.from({ length: 4 }, (_, i) => (
            <Stack key={i} spacing={0.25}>
              <Skeleton variant="text" width="40%" />
              <Skeleton variant="text" width="70%" />
            </Stack>
          ))}
        </Box>
      </Stack>
    </CardContent>
  </Card>
)

const CardSkeleton = memo(CardSkeletonImpl)

/** Card-mode loading state: `rowCount` skeleton cards. */
export const DataGridCardsSkeleton = ({ rowCount }: { rowCount: number }) => (
  <>
    {Array.from({ length: rowCount }, (_, i) => (
      <CardSkeleton key={i} />
    ))}
  </>
)
