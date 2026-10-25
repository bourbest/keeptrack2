import { Typography } from '@mui/material'
import type { TitleField } from '@src/types/form-template'
import { useLabel } from './useLabel'

const HEADINGS = ['h2', 'h3', 'h4', 'h5', 'h6'] as const

/** `headerLevel` 1 is a section heading (`h2`): the page owns the `h1`. */
const TemplateTitle = ({ field }: { field: TitleField }) => {
  const label = useLabel()
  const variant = HEADINGS[Math.min(Math.max(field.headerLevel, 1), HEADINGS.length) - 1]
  return <Typography variant={variant}>{label(field.labels)}</Typography>
}

export default TemplateTitle
