import type { SxProps, Theme } from '@mui/material'
import { useLayoutEffect, type RefObject } from 'react'
import { scrollParent } from '../scrollport'

/** Not in TypeScript's DOM lib yet; only read after {@link supportsScrollTimeline}. */
declare const ScrollTimeline: new (options: { source: Element; axis: 'block' | 'inline' }) => AnimationTimeline

const supportsScrollTimeline = (): boolean => typeof window !== 'undefined' && 'ScrollTimeline' in window

/**
 * How far, in px, a following header tucks under the band above it. The toolbar is
 * CSS-sticky, so the browser snaps it to whole pixels; the header is translated, and a
 * fractional translation paints at sub-pixel precision. Resting exactly on the line,
 * the two edges round apart and a hairline of rows shows through between them. The
 * band above outranks the header, so the overlap never shows.
 */
const SEAM_OVERLAP = 1

/** A CSS length (`64`, `'4rem'`, `'calc(…)'`) in px, resolved against `host`. */
const toPx = (value: number | string, host: HTMLElement): number => {
  if (typeof value === 'number') return value
  const probe = document.createElement('div')
  probe.style.cssText = `position:absolute;visibility:hidden;height:${value}`
  host.appendChild(probe)
  const px = probe.getBoundingClientRect().height
  probe.remove()
  return px
}

/** The header's offset at a given page scroll: at rest, then riding the sticky line, then parked on the last row. */
const offsetAt = (scrollTop: number, start: number, travel: number): number =>
  Math.min(Math.max(scrollTop - start, 0), travel)

/**
 * The offset curve as keyframes over the scroller's **whole** scroll range: flat at
 * 0, a straight rise between `start` and `start + travel`, flat at `travel`. The
 * breakpoints become keyframe offsets, so a linear animation reproduces
 * {@link offsetAt} exactly — without `animation-range`, whose start Chrome does not
 * reliably apply to an animation it has just created.
 */
const followKeyframes = (maxScroll: number, start: number, travel: number): Keyframe[] => {
  if (maxScroll <= 0) return [{ transform: 'translateY(0px)' }]
  const breakpoints = [0, start, start + travel, maxScroll].filter((y) => y >= 0 && y <= maxScroll)
  return [...new Set(breakpoints)]
    .sort((a, b) => a - b)
    .map((y) => ({ offset: y / maxScroll, transform: `translateY(${offsetAt(y, start, travel)}px)` }))
}

/**
 * Makes a grid's header row follow the **page's** vertical scroll while the table
 * scrolls sideways in its own box.
 *
 * `position: sticky` cannot do this. The box that scrolls the table sideways has
 * `overflow-x: auto`, which makes it a scrollport on both axes, and a sticky header
 * inside a scrollport sticks to that box rather than the page. Moving the header out
 * of the table would free it, at the price of two tables whose columns have to be kept
 * aligned by hand. So the header stays in the one table — where the browser aligns
 * every column and the horizontal scroll carries header and body together — and is
 * **translated** down instead:
 *
 *   offset = clamp(pageScrollTop − start, 0, travel)
 *
 * where `start` is the scroll offset at which the table's top reaches the sticky line
 * (the published chrome plus the toolbar) and `travel` is the table's height less the
 * header's, so the header comes to rest on the last row rather than leaving the table.
 *
 * The translation is a **scroll-driven animation** (`ScrollTimeline` on the page's
 * scroller), so the compositor moves the header in the same frame as the scroll and
 * it never trails the page. JS only measures — on a resize of the table, the header,
 * the scroller, its content, or any box between the grid and the scroller — and
 * rewrites the keyframes; nothing runs per scroll. Where `ScrollTimeline` is not
 * supported, a passive scroll listener applies the same formula instead.
 */
export const usePageStickyHeader = ({
  enabled,
  containerRef,
  tableRef,
  headRef,
  stickyTop,
}: {
  enabled: boolean
  /** The grid's outer box: the scroller is looked up from here, skipping the grid's own sideways scroller. */
  containerRef: RefObject<HTMLElement | null>
  tableRef: RefObject<HTMLElement | null>
  headRef: RefObject<HTMLElement | null>
  /** The sticky line, in px or CSS: the app's chrome plus the grid's own toolbar. */
  stickyTop: number | string
}): SxProps<Theme> | undefined => {
  useLayoutEffect(() => {
    const container = containerRef.current
    const table = tableRef.current
    const head = headRef.current
    if (!enabled || !container || !table || !head) return

    // `null` is the document: the window scrolls, and the root element is the source.
    const scroller = scrollParent(container)
    const source = scroller ?? document.documentElement
    const stickyPx = toPx(stickyTop, container) - SEAM_OVERLAP

    const animation = supportsScrollTimeline()
      ? head.animate([{ transform: 'translateY(0px)' }], {
          timeline: new ScrollTimeline({ source, axis: 'block' }),
          fill: 'both',
          easing: 'linear',
        })
      : null

    let start = 0
    let travel = 0

    const follow = () => {
      const offset = offsetAt(source.scrollTop, start, travel)
      head.style.transform = offset > 0 ? `translateY(${offset}px)` : ''
    }

    const measure = () => {
      // Layout boxes, not painted ones: the header's own translation never feeds back
      // into where the table is, and fractional heights keep it on the sticky line to
      // the sub-pixel.
      const sourceTop = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0
      const tableRect = table.getBoundingClientRect()
      start = tableRect.top - sourceTop + source.scrollTop - stickyPx
      travel = Math.max(0, tableRect.height - head.getBoundingClientRect().height)
      if (animation) {
        ;(animation.effect as KeyframeEffect).setKeyframes(
          followKeyframes(source.scrollHeight - source.clientHeight, start, travel),
        )
      } else {
        follow()
      }
    }

    measure()

    // A box above the grid that grows moves the table without resizing it, but it
    // resizes an ancestor the two share — so every box up to the scroller is watched.
    // The scroller and its content are watched too, because the keyframes are laid
    // over its whole scroll range and move whenever that range does.
    const observer = new ResizeObserver(measure)
    observer.observe(table)
    observer.observe(head)
    for (let node = container.parentElement; node && node !== scroller; node = node.parentElement) {
      observer.observe(node)
    }
    observer.observe(source)
    for (const child of Array.from(source.children)) observer.observe(child)
    window.addEventListener('resize', measure)

    const scrollTarget: HTMLElement | Window = scroller ?? window
    if (!animation) scrollTarget.addEventListener('scroll', follow, { passive: true })

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      if (animation) animation.cancel()
      else scrollTarget.removeEventListener('scroll', follow)
      head.style.transform = ''
    }
  }, [enabled, containerRef, tableRef, headRef, stickyTop])

  // Rows scroll under the header, never over it; its band is already opaque.
  return enabled ? { position: 'relative', zIndex: 3 } : undefined
}
