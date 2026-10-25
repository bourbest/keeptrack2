import { Popover, styled, type PopoverProps } from '@mui/material'
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { schemePalette } from '../theme/vars'

// The little square that, rotated 45°, reads as a caret bridging the gap to the
// anchor. Two of its sides carry the paper's border so it looks continuous with
// the surface edge; the rest is tucked under the paper.
const ARROW_SIZE = 10
// Keep the arrow's centre this far from a paper corner so it never rides over
// the rounded edge when the anchor sits near the paper's end.
const EDGE_GAP = 14

// The dropdown surface (rounded + bordered + shadowed, like `MuiMenu`), plus
// `overflow: visible` so the arrow can sit outside the paper edge.
const StyledPopover = styled(Popover, {
  shouldForwardProp: (prop) => prop !== 'side',
})<{ side: 'top' | 'bottom' }>(({ theme, side }) => {
  const onBottom = side === 'bottom'
  return {
    '& .MuiPopover-paper': {
      overflow: 'visible',
      marginTop: onBottom ? theme.spacing(1) : undefined,
      marginBottom: onBottom ? undefined : theme.spacing(1),
      borderRadius: theme.shape.borderRadius,
      border: `1px solid ${schemePalette(theme).divider}`,
      boxShadow: theme.shadows[3],
    },
  }
})

// A real element (not a `::before`) rendered as the paper's first child, so its
// `left` is driven by plain React state and MUI's `Grow` transition can't strip
// it. `background: inherit` copies the paper's fill — color *and* elevation
// overlay — so it always matches the surface. Absolutely positioned against the
// paper, it defaults to centre until the measure lands.
const Arrow = styled('span', {
  shouldForwardProp: (prop) => prop !== 'side',
})<{ side: 'top' | 'bottom' }>(({ theme, side }) => {
  const border = `1px solid ${schemePalette(theme).divider}`
  const onBottom = side === 'bottom'
  return {
    position: 'absolute',
    width: ARROW_SIZE,
    height: ARROW_SIZE,
    left: '50%',
    marginLeft: -ARROW_SIZE / 2,
    background: 'inherit',
    transform: 'rotate(45deg)',
    ...(onBottom
      ? { top: -ARROW_SIZE / 2, borderTop: border, borderLeft: border }
      : { bottom: -ARROW_SIZE / 2, borderBottom: border, borderRight: border }),
  }
})

export interface ArrowPopoverProps extends Omit<PopoverProps, 'anchorOrigin' | 'transformOrigin'> {
  /** Which side of the anchor the popover sits on. Default: `'bottom'`. */
  side?: 'top' | 'bottom'
  children: ReactNode
}

/**
 * A `Popover` with a caret pointing at its anchor — the callout look from the
 * mockups. Drop-in for `Popover` (drive it with `useMenu()`'s tuple): pass
 * `open` / `anchorEl` / `onClose` and put any content inside.
 *
 * The origins are owned by the component (paper centred on the anchor), and the
 * arrow is then measured onto the anchor's exact centre — so it keeps pointing
 * at the trigger even when MUI clamps a wide paper against a viewport edge and
 * shifts it off-centre. `side` flips it above or below the anchor.
 *
 * @example
 * const [buttonProps, menuProps] = useMenu()
 * return (
 *   <>
 *     <Button {...buttonProps}>Need help?</Button>
 *     <ArrowPopover {...menuProps}>
 *       <Box sx={{ p: 2 }}>…</Box>
 *     </ArrowPopover>
 *   </>
 * )
 */
const ArrowPopover = ({ side = 'bottom', children, anchorEl, open, ...popoverProps }: ArrowPopoverProps) => {
  const arrowRef = useRef<HTMLSpanElement | null>(null)
  const [arrowLeft, setArrowLeft] = useState<number>()

  // Point the arrow at the anchor's horizontal centre within the paper. We read
  // `offsetLeft` / `offsetWidth` (layout metrics) rather than `getBoundingClientRect`
  // so the measurement is immune to the `Grow` scale animation — correct even
  // measured mid-transition. The arrow's parent element is the paper.
  const reposition = useCallback(() => {
    const anchor = typeof anchorEl === 'function' ? anchorEl() : anchorEl
    const paper = arrowRef.current?.parentElement
    if (!anchor || !paper) return
    const a = anchor.getBoundingClientRect()
    const centre = a.left + a.width / 2 - paper.offsetLeft
    setArrowLeft(Math.max(EDGE_GAP, Math.min(centre, paper.offsetWidth - EDGE_GAP)))
  }, [anchorEl])

  useLayoutEffect(() => {
    if (!open) {
      // Drop the stale offset so a reopen re-measures (hidden until then).
      setArrowLeft(undefined)
      return
    }
    // MUI's Modal mounts the paper a commit later, so poll until it exists, then
    // measure. Re-measure on the same events MUI repositions the paper on.
    let raf = 0
    const measure = () => {
      if (arrowRef.current?.parentElement) reposition()
      else raf = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', reposition)
      window.removeEventListener('scroll', reposition, true)
    }
  }, [open, reposition])

  return (
    <StyledPopover
      side={side}
      open={open}
      anchorEl={anchorEl}
      anchorOrigin={{ vertical: side === 'bottom' ? 'bottom' : 'top', horizontal: 'center' }}
      transformOrigin={{ vertical: side === 'bottom' ? 'top' : 'bottom', horizontal: 'center' }}
      {...popoverProps}
    >
      {/* Hidden until measured so it never flashes at the centre fallback first. */}
      <Arrow ref={arrowRef} side={side} style={{ left: arrowLeft, visibility: arrowLeft === undefined ? 'hidden' : 'visible' }} />
      {children}
    </StyledPopover>
  )
}

export default ArrowPopover
