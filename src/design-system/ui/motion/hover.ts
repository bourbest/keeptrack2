import { motionStyles } from './registry'

/**
 * Interactive-card hover — the registry's `lift`. Spread into a clickable card/surface's
 * `sx` (`sx={hoverLift}` — it's a theme callback) to make it read as pressable.
 */
export const hoverLift = motionStyles('lift')
