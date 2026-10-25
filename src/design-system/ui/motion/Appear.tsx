import { Box, type BoxProps, styled } from '@mui/material'
import { forwardRef } from 'react'
import { motionStyles } from './registry'

export interface AppearProps extends BoxProps {
  /**
   * Delay before the entrance plays, in ms. Pass an incrementing value per item
   * (e.g. `index * 70`) to stagger a list/grid of cards. Default `0`.
   */
  delay?: number
}

// Static so `CardGrid` can see through the wrapper to the card it animates.
export const APPEAR_CLASS = 'DsAppear-root'

// Base entrance styling lives in `styled` (the DS convention) so the consumer's
// `sx` can flow straight through and merge on top — no manual sx-array spread.
const AppearRoot = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'delay',
})<{ delay: number }>(({ theme, delay }) => motionStyles('appear', { delay })(theme))

/**
 * Fades content in with a subtle upward rise on mount. Three uses:
 * - a single mounting element → `<Appear>…</Appear>`
 * - a staggered list/grid → map items with `delay={i * 70}`
 * - content that *changes* (e.g. a tab/step panel) → give it a `key` that changes
 *   so React remounts and the entrance replays.
 *
 * Respects `prefers-reduced-motion` (no animation).
 */
const Appear = forwardRef<HTMLDivElement, AppearProps>(({ delay = 0, className, ...props }, ref) => (
  <AppearRoot
    ref={ref}
    delay={delay}
    className={className ? `${APPEAR_CLASS} ${className}` : APPEAR_CLASS}
    {...props}
  />
))

Appear.displayName = 'Appear'

export default Appear
