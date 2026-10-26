import { Typography } from '@mui/material'
import type { TitleField } from '@src/types/form-template'
import { useLabel } from './useLabel'

const HEADINGS = ['h2', 'h3', 'h4', 'h5', 'h6'] as const

const heading = (index: number) => HEADINGS[Math.min(Math.max(index, 0), HEADINGS.length - 1)]

interface TemplateTitleProps {
  field: TitleField
  /** Levels the element goes down when the template sits under a heading of its own (a card's `h3`); looks unchanged. */
  headingOffset?: number
}

/** `headerLevel` 1 is a section heading (`h2`): the page owns the `h1`. */
const TemplateTitle = ({ field, headingOffset = 0 }: TemplateTitleProps) => {
  const label = useLabel()
  const index = field.headerLevel - 1
  return (
    <Typography variant={heading(index)} component={heading(index + headingOffset)}>
      {label(field.labels)}
    </Typography>
  )
}

export default TemplateTitle
