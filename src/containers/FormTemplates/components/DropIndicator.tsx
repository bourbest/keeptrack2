import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'
import { Box, useTheme } from '@mui/material'

const THICKNESS = 3

/** Where the dragged item will land: a line on the edge of the target, centred in the gap (half of `spacing(2)`). */
const DropIndicator = ({ edge }: { edge: Edge }) => {
  const theme = useTheme()
  const offset = `calc(${theme.spacing(-1)} - ${THICKNESS / 2}px)`
  const isHorizontal = edge === 'top' || edge === 'bottom'

  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        zIndex: 2,
        bgcolor: 'primary.main',
        borderRadius: THICKNESS,
        pointerEvents: 'none',
        ...(isHorizontal
          ? { left: 0, right: 0, height: THICKNESS, [edge]: offset }
          : { top: 0, bottom: 0, width: THICKNESS, [edge]: offset }),
      }}
    />
  )
}

export default DropIndicator
