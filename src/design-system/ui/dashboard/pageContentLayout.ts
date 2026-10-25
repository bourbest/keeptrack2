import type { ContainerProps } from '@mui/material'
import { createContext, useContext, useEffect } from 'react'

/**
 * The content-width layout the current page (`PageContainer`) renders under. The
 * dashboard page-action footer reads it so the pinned action row lines up to the
 * same centered `maxWidth` (or full width) as the page content above it, instead
 * of spanning the whole padded width on its own.
 */
export interface PageContentLayout {
  /** `true` when the page spans the full content width; `false` when centered. */
  fullWidth: boolean
  /** The centered content max width used when not `fullWidth`. */
  maxWidth: ContainerProps['maxWidth']
}

/**
 * Matches `PageContainer`'s own default (full width) — the layout the footer
 * assumes when no page has reported one.
 */
export const DEFAULT_PAGE_CONTENT_LAYOUT: PageContentLayout = { fullWidth: true, maxWidth: false }

/**
 * Setter the `PageActionRegion` provides so the mounted `PageContainer` can report
 * its content layout up to the footer. No-op by default — a `PageContainer` used
 * outside the dashboard shell simply reports into the void.
 */
export const ReportPageContentLayoutContext = createContext<(layout: PageContentLayout) => void>(() => {})

/**
 * Report this page's content layout to the surrounding dashboard footer for as
 * long as the page is mounted, resetting to the default when it unmounts.
 */
export const useReportPageContentLayout = ({ fullWidth, maxWidth }: PageContentLayout) => {
  const report = useContext(ReportPageContentLayoutContext)
  useEffect(() => {
    report({ fullWidth, maxWidth })
    return () => report(DEFAULT_PAGE_CONTENT_LAYOUT)
  }, [report, fullWidth, maxWidth])
}
