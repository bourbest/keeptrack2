import { Box, Paper, Table, TableContainer, TablePagination } from '@mui/material'
import type { ReactNode } from 'react'

interface TableCardProps {
  /** Above the table: a `SelectionToolbar`. */
  toolbar?: ReactNode
  /** 1-based `page`; shown only past one page. */
  pagination?: { count: number; page: number; pageSize: number; onPageChange: (page: number) => void }
  /**
   * The header sticks below the app bar and the pagination to the window's bottom. No `TableContainer` then: its
   * overflow would make them stick to it rather than to the window.
   */
  sticky?: boolean
  /** `TableHead` and `TableBody`. */
  children: ReactNode
}

/** A table in an outlined paper, with its selection toolbar and pagination. */
const TableCard = ({ toolbar, pagination, sticky, children }: TableCardProps) => {
  const table = (
    // Below the fixed app bar: the default MUI toolbar's height.
    <Table stickyHeader={sticky} sx={sticky ? { '& thead th': { top: { xs: 56, sm: 64 } } } : undefined}>
      {children}
    </Table>
  )

  return (
    <Paper variant="outlined">
      {toolbar}
      {sticky ? table : <TableContainer>{table}</TableContainer>}
      {pagination && pagination.count > pagination.pageSize && (
        <Box
          sx={[
            { borderTop: 1, borderColor: 'divider' },
            !!sticky && { position: 'sticky', bottom: 0, zIndex: 2, bgcolor: 'background.paper' },
          ]}
        >
          <TablePagination
            component="div"
            count={pagination.count}
            page={pagination.page - 1}
            rowsPerPage={pagination.pageSize}
            rowsPerPageOptions={[]}
            onPageChange={(_event, index) => pagination.onPageChange(index + 1)}
          />
        </Box>
      )}
    </Paper>
  )
}

export default TableCard
