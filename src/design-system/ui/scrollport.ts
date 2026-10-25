import { useLayoutEffect, useState, type RefObject } from 'react'

/**
 * The nearest scrolling ancestor: the box a sticky or capped descendant travels inside.
 * `null` when the document itself scrolls.
 */
export const scrollParent = (element: HTMLElement): HTMLElement | null => {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if (overflowY === 'auto' || overflowY === 'scroll') return node
  }
  return null
}

/**
 * The height of the scrollport an element lives in — **measured**, never assumed,
 * for the same reason `StickyOffsetProvider` exists: the dashboard's scroller is
 * the viewport less the app bar less a claimed action footer, each of which can
 * come and go, and a consuming shell may put the page in something else entirely.
 * `100vh` overshoots by exactly that chrome.
 *
 * `null` before the first measurement, which every caller reads as "don't cap yet"
 * — so the first paint is an uncapped box rather than a zero-height one.
 */
export const useScrollportHeight = (ref: RefObject<HTMLElement | null>): number | null => {
  const [height, setHeight] = useState<number | null>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const scroller = scrollParent(element)

    // No scrolling ancestor: the document scrolls, so the window *is* the scrollport.
    // Its height doesn't grow with content, so a resize is the only thing to watch —
    // and a ResizeObserver on the root element would instead watch the content, which
    // the cap changes, feeding back on itself.
    if (!scroller) {
      const measure = () => setHeight(window.innerHeight)
      measure()
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }

    const measure = () => setHeight(scroller.clientHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [ref])

  return height
}
