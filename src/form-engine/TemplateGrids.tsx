import { Grid, Stack } from '@mui/material'
import type { FormField, FormTemplate } from '@src/types/form-template'
import type { ReactNode } from 'react'

interface TemplateGridsProps {
  template: FormTemplate
  renderField: (field: FormField) => ReactNode
}

/** A template's layout: each grid lays its fields out in rows of `columnCount` equal columns, stacked on small screens. */
const TemplateGrids = ({ template, renderField }: TemplateGridsProps) => (
  <Stack spacing={2}>
    {template.grids.map((grid) => (
      <Grid key={grid.id} container spacing={2}>
        {grid.fields.map((field) => (
          <Grid key={field.id} size={{ xs: 12, md: 12 / grid.columnCount }}>
            {renderField(field)}
          </Grid>
        ))}
      </Grid>
    ))}
  </Stack>
)

export default TemplateGrids
