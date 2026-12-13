import { Grid, Stack, type Theme } from '@mui/material'
import type { FormField, FormTemplate } from '@src/types/form-template'
import type { ReactNode } from 'react'

interface TemplateGridsProps {
  template: FormTemplate
  renderField: (field: FormField) => ReactNode
}

const SPACING = 2

/**
 * A column's width when printing: a Letter page (about 720 px) is below `md`, the columns are kept anyway. The same
 * width as the grid's own (`columnCount` columns, `SPACING` between them).
 */
const printColumnSx = (columnCount: number) => (theme: Theme) => ({
  '@media print': { width: `calc((100% - ${theme.spacing(SPACING * (columnCount - 1))}) / ${columnCount})` },
})

/** Rows closer together on paper, as dense as the old app's printed documents. */
const printRowGapSx = (spacing: number) => (theme: Theme) => ({ '@media print': { rowGap: theme.spacing(spacing) } })

/**
 * A template's layout: each grid lays its fields out in rows of `columnCount` equal columns, stacked on small screens
 * but not on paper.
 */
const TemplateGrids = ({ template, renderField }: TemplateGridsProps) => (
  <Stack spacing={2} useFlexGap sx={printRowGapSx(1)}>
    {template.grids.map((grid) => (
      <Grid key={grid.id} container spacing={SPACING} sx={printRowGapSx(0.5)}>
        {grid.fields.map((field) => (
          <Grid key={field.id} size={{ xs: 12, md: 12 / grid.columnCount }} sx={printColumnSx(grid.columnCount)}>
            {renderField(field)}
          </Grid>
        ))}
      </Grid>
    ))}
  </Stack>
)

export default TemplateGrids
