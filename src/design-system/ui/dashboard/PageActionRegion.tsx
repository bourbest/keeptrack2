import { Container, Card, styled } from '@mui/material'
import { ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { schemePalette } from '../theme/vars'
import { FOOTER_HEIGHT } from './constants'
import { PageActionContext, PageActionSlot } from './pageActionContext'
import { DEFAULT_PAGE_CONTENT_LAYOUT, PageContentLayout, ReportPageContentLayoutContext } from './pageContentLayout'

/**
 * The footer surface. A `Card` so the background comes from the theme, with the
 * shadow scale's lowest step for its lift — a subtle one, not the app bar's weight.
 * It spans the full width edge-to-edge; the inner Container's native gutters inset the content
 * to match the page. Stays collapsed until a form `claim`s it: only then does it
 * take its fixed height and column-center its inner Container (column, not row, so
 * the action row keeps its width).
 *
 * Height is `FOOTER_HEIGHT + 1` so the 1px top-border divider sits on top of a
 * full `FOOTER_HEIGHT` of content (MUI's `box-sizing: border-box` would otherwise
 * fold the border into the height). That mirrors the sidebar footer, whose 1px
 * Divider is a separate element above its `FOOTER_HEIGHT` band — so both bottom
 * bands share one continuous divider line and the same content height.
 */
const PageActionFooter = styled(Card, {
  shouldForwardProp: (prop) => prop !== 'claimed',
})<{ claimed: boolean }>(({ theme, claimed }) => ({
  flexShrink: 0,
  boxShadow: theme.shadows[1],
  ...(claimed
    ? {
        height: FOOTER_HEIGHT + 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        borderTop: `1px solid ${schemePalette(theme).divider}`,
      }
    : { display: 'none' }),
}))

export interface PageActionRegionProps {
  /** The dashboard scroller (the `<main>` region rendering the routed page). */
  children: ReactNode
}

/**
 * Wraps the dashboard scroller and renders a pinned, full-width action footer as
 * its trailing sibling — the bottom-edge counterpart to the system-banner region.
 * The footer is the portal target a `FormContainer pageActions` fills; it stays
 * collapsed (zero height, no chrome) until a form claims it, so a page that never
 * pins actions looks exactly as before. One slot per page: a second concurrent
 * claim is rejected and logged, so two pinned forms can't fight over the footer.
 */
const PageActionRegion = ({ children }: PageActionRegionProps) => {
  // State-backed callback ref: the context updates once the footer node attaches.
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [claimed, setClaimed] = useState(false)
  const claimedRef = useRef(false)

  // The current page's content layout, reported by the mounted PageContainer, so
  // the footer's action row can align to the same centered width as the content.
  const [layout, setLayout] = useState<PageContentLayout>(DEFAULT_PAGE_CONTENT_LAYOUT)
  const reportLayout = useCallback((next: PageContentLayout) => setLayout(next), [])

  const claim = useCallback(() => {
    if (claimedRef.current) {
      console.error(
        'PageActionRegion: the pinned action slot is already claimed. Only one ' +
          'FormContainer per page may use `pageActions`; ignoring the extra one.',
      )
      return false
    }
    claimedRef.current = true
    setClaimed(true)
    return true
  }, [])

  const release = useCallback(() => {
    claimedRef.current = false
    setClaimed(false)
  }, [])

  // `claimed` is deliberately not a dependency — toggling the footer's visibility
  // must not change the slot identity, or the claiming effect would churn.
  const slot = useMemo<PageActionSlot>(() => ({ node, claim, release }), [node, claim, release])

  return (
    <PageActionContext.Provider value={slot}>
      <ReportPageContentLayoutContext.Provider value={reportLayout}>
        {children}
        <PageActionFooter claimed={claimed} square>
          {/* Portal target, width-matched to the page content: same centered
              `maxWidth` (or full width) and native Container gutters as
              PageContainer, so the action row lines up with the content above. */}
          <Container ref={setNode} maxWidth={layout.fullWidth ? false : layout.maxWidth} />
        </PageActionFooter>
      </ReportPageContentLayoutContext.Provider>
    </PageActionContext.Provider>
  )
}

export default PageActionRegion
