import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import type { TableColumn, TableField, TableLine } from '@src/types/form-template'
import { useId, type ReactNode } from 'react'
import { useLabel } from './useLabel'

interface TemplateTableProps {
  field: TableField
  renderCell: (line: TableLine, column: TableColumn) => ReactNode
}

const widthOf = (column: TableColumn | undefined) => (column?.width ? `${column.width}px` : undefined)

/**
 * A table field: the first column heads the line labels, the others hold the cells. Archived lines and columns are
 * hidden, data included; the first column stays, with an empty header when archived.
 */
const TemplateTable = ({ field, renderCell }: TemplateTableProps) => {
  const label = useLabel()
  const [labelColumn, ...cellColumns] = field.columns
  const columns = cellColumns.filter((column) => !column.isArchived)
  const lines = field.lines.filter((line) => !line.isArchived)
  const title = label(field.labels)
  const titleId = useId()

  return (
    <>
      {title && (
        <Typography id={titleId} variant="subtitle2" gutterBottom>
          {title}
        </Typography>
      )}
      <TableContainer>
        <Table
          aria-labelledby={title ? titleId : undefined}
          // In a collapsed table, the last row's (paler) cell border wins over the table's: removed so the frame closes.
          sx={{ border: 1, borderColor: 'divider', '& tbody tr:last-child > *': { borderBottom: 0 } }}
        >
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: widthOf(labelColumn) }}>
                {labelColumn && !labelColumn.isArchived && labelColumn.label}
              </TableCell>
              {columns.map((column) => (
                <TableCell key={column.id} sx={{ width: widthOf(column) }}>
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell component="th" scope="row">
                  {line.label}
                </TableCell>
                {columns.map((column) => (
                  <TableCell key={column.id}>{renderCell(line, column)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}

export default TemplateTable
