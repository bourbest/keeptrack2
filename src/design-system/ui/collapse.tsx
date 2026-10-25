import { ChevronDown, ChevronUp } from 'lucide-react'
import Icon from './components/Icon'
import { useCallback, useId, useMemo, useState, type ReactNode } from 'react'

export interface UseCollapseOptions {
  /** Expanded on first render. Defaults to `false`. */
  defaultExpanded?: boolean
}

/**
 * Hook for a disclosure (expand/collapse) toggle — the sibling of `useMenu`.
 *
 * Owns the open/closed state, the accessibility wiring between a trigger and the
 * region it controls, and the chevron icon (so callers stop re-picking
 * ExpandMore/ExpandLess by hand).
 *
 * @returns
 * - `expanded` — current state
 * - `toggle` / `expand` / `collapse` — state setters
 * - `triggerProps` — spread on the toggle control (carries `aria-expanded`,
 *   `aria-controls`, `onClick`)
 * - `regionProps` — spread on the MUI `Collapse` (carries `in`, `id`,
 *   `aria-labelledby`)
 * - `icon` — the chevron matching the current state
 *
 * @example
 * ```tsx
 * const { triggerProps, regionProps, icon } = useCollapse()
 * <ListItemButton {...triggerProps}><ListItemText primary="More" />{icon}</ListItemButton>
 * <Collapse {...regionProps}>…</Collapse>
 * ```
 */
export const useCollapse = ({ defaultExpanded = false }: UseCollapseOptions = {}) => {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const regionId = useId()
  const triggerId = useId()

  const toggle = useCallback(() => setExpanded((x) => !x), [])
  const expand = useCallback(() => setExpanded(true), [])
  const collapse = useCallback(() => setExpanded(false), [])

  const triggerProps = useMemo(
    () => ({
      id: triggerId,
      'aria-controls': regionId,
      'aria-expanded': expanded,
      onClick: toggle,
    }),
    [triggerId, regionId, expanded, toggle],
  )

  const regionProps = useMemo(
    () => ({
      id: regionId,
      'aria-labelledby': triggerId,
      in: expanded,
    }),
    [regionId, triggerId, expanded],
  )

  const icon: ReactNode = expanded ? <Icon icon={ChevronUp} size="sm" /> : <Icon icon={ChevronDown} size="sm" />

  return { expanded, toggle, expand, collapse, triggerProps, regionProps, icon }
}
