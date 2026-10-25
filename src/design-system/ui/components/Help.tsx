import { Tooltip } from '@mui/material'
import { CircleHelp } from 'lucide-react'
import Icon from './Icon'

export interface HelpProps {
  title: string
}

const Help = ({ title }: HelpProps) => {
  return (
    <Tooltip title={title}>
      <span style={{ cursor: 'help', display: 'inline-flex' }}>
        {/* `inherit` sizes the glyph to the surrounding text, so it reads as an
            inline affordance next to whatever it annotates. */}
        <Icon icon={CircleHelp} size="inherit" />
      </span>
    </Tooltip>
  )
}

export default Help
