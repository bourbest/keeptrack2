import { ButtonGroup, styled } from '@mui/material'
import { ChevronLeft, ChevronRight, ChevronsLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import Icon from '../components/Icon'
import { schemePalette } from '../theme/vars'

// A single pager button. The neutral (grey/white) look comes from the MuiButton
// `outlinedSecondary` theme override; this adds the square min-width and, for the
// current page, the mockup's pale-splash fill + navy label/outline.
const PageButton = styled(ActionButton, {
  shouldForwardProp: (prop) => prop !== 'selected',
})<{ selected?: boolean }>(({ theme, selected }) => {
  const palette = schemePalette(theme)
  return {
    minWidth: 40,
    ...(selected && {
      // The connected ButtonGroup collapses the shared right border and neighbors
      // overlap it by -1px, so an inset outline (immune to the collapse) plus a
      // raised z-index ring all four sides of the current page on top.
      position: 'relative',
      zIndex: 2,
      color: palette.primary.main,
      borderColor: palette.primary.main,
      backgroundColor: palette.secondary.background,
      outline: `1px solid ${palette.primary.main}`,
      outlineOffset: '-1px',
      '&:hover': {
        backgroundColor: palette.secondary.backgroundHover,
        borderColor: palette.primary.main,
      },
    }),
  }
})

interface DataGridPagerProps {
  currentPage: number
  prevDisabled: boolean
  nextDisabled: boolean
  /** Navigate to a 1-based page. */
  onGoToPage: (page: number) => void
}

/**
 * `« ‹ · page-window · ›` pager, as a single connected `ButtonGroup`. We only ever
 * know `offset`/`limit` plus a has-next heuristic — never a page count — so the
 * window is a confident slice: the previous page (when not first), the current
 * page (filled, non-navigating), and the next page (only when one is known to
 * exist). The "go to first" jump is the leading segment from page 3 on; on pages
 * 1–2 it's redundant with Previous / the previous-page number, so it's hidden.
 *
 * `ButtonGroup` supplies the connected styling via context; the role buttons keep
 * their own locked variant/color (current page filled, the rest outlined).
 */
export const DataGridPager = ({ currentPage, prevDisabled, nextDisabled, onGoToPage }: DataGridPagerProps) => {
  const { t } = useTranslation('global')

  const pages: number[] = []
  if (currentPage > 1) pages.push(currentPage - 1)
  pages.push(currentPage)
  if (!nextDisabled) pages.push(currentPage + 1)

  return (
    <ButtonGroup variant="outlined" color="inherit" size="small">
      {currentPage > 2 && (
        <PageButton
          title={t('dataGrid.firstPage')}
          aria-label={t('dataGrid.firstPage')}
          onClick={() => onGoToPage(1)}
        >
          <Icon icon={ChevronsLeft} size="sm" />
        </PageButton>
      )}

      <PageButton
        title={t('dataGrid.previous')}
        aria-label={t('dataGrid.previous')}
        disabled={prevDisabled}
        onClick={() => onGoToPage(currentPage - 1)}
      >
        <Icon icon={ChevronLeft} size="sm" />
      </PageButton>

      {pages.map((page) => {
        const isCurrent = page === currentPage
        return (
          <PageButton
            key={page}
            emphasis="normal"
            selected={isCurrent}
            aria-current={isCurrent ? 'page' : undefined}
            aria-label={t('dataGrid.goToPage', { page })}
            onClick={isCurrent ? undefined : () => onGoToPage(page)}
          >
            {page}
          </PageButton>
        )
      })}

      <PageButton
        title={t('dataGrid.next')}
        aria-label={t('dataGrid.next')}
        disabled={nextDisabled}
        onClick={() => onGoToPage(currentPage + 1)}
      >
        <Icon icon={ChevronRight} size="sm" />
      </PageButton>
    </ButtonGroup>
  )
}
