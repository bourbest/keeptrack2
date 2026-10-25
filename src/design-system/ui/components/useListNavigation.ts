import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useShortcut } from '../shortcut/useShortcut'

/** Which arrow pair moves the highlight. */
export type ListNavigationOrientation = 'vertical' | 'horizontal'

/** Where DOM focus lives while the highlight moves. */
export type ListNavigationFocus = 'roving' | 'virtual' | 'ambient'

const ARROWS: Record<ListNavigationOrientation, { prev: string; next: string }> = {
  vertical: { prev: 'ArrowUp', next: 'ArrowDown' },
  horizontal: { prev: 'ArrowLeft', next: 'ArrowRight' },
}

// Surfaces that own the arrow keys themselves. An `'ambient'` list claims them
// page-wide, so it stands down inside one of these unless the list is in it.
const OWNS_ARROWS = '[role="dialog"], [role="menu"], [role="listbox"], [role="grid"]'

// Where Enter already means something. `'ambient'` binds Enter page-wide, and a
// focused button's own activation outranks the highlighted row's.
const OWNS_ENTER = 'button, summary, a[href], [role="button"], [role="link"], [role="menuitem"]'

const closestSurface = (event: KeyboardEvent, selector: string): HTMLElement | null => {
  const target = event.target
  return target instanceof HTMLElement ? target.closest<HTMLElement>(selector) : null
}

export interface UseListNavigationOptions {
  /** Number of rows currently rendered, in the order `getItemProps` is called. */
  count: number
  /**
   * Enter on the active row. A row that is itself a button (`ListItemButton`)
   * handles Enter natively — see `onKeyDown` — so this is what a list whose
   * focus is `'virtual'` or `'ambient'` activates with.
   */
  onActivate?: (index: number) => void
  /**
   * Where focus lives while navigating.
   *
   * - `'roving'` (default) moves DOM focus onto the active row, which is the
   *   list's only tab stop.
   * - `'virtual'` keeps focus on an outside control — a search field driving the
   *   list — and moves only the highlight, so the rows are not tab stops at all.
   *   Point that control at `activeDescendant` so the move is announced.
   * - `'ambient'` is `'virtual'` without the driving control: the hook binds its
   *   own arrows (and Enter, if `onActivate` is set) through the shortcut
   *   registry on mount, so the list is arrow-driven with focus anywhere on the
   *   page. `onKeyDown` stays available and is the only way to get Home / End,
   *   which are left unbound so two ambient lists cannot fight over them.
   */
  focus?: ListNavigationFocus
  /**
   * Which arrows move the highlight. Default `'vertical'` (↑ ↓); `'horizontal'`
   * takes ← → instead, so two lists can be navigated at once — one per axis.
   * This names the keys, not the layout: a queue stacked down the page is
   * `'horizontal'` if ← → are what step through it.
   */
  orientation?: ListNavigationOrientation
  /** Ignore key events while false. Default `true`. */
  enabled?: boolean
}

export interface ListNavigationItemProps {
  /** Stable per-row id — what `activeDescendant` points at. */
  id: string
  ref: (element: HTMLElement | null) => void
  tabIndex: number
  onFocus?: () => void
}

export interface ListNavigation {
  /** Index of the active row — clamped to `count`, so a shrinking list stays valid. */
  active: number
  /** Move the highlight without taking DOM focus (a reset to 0 after the list changes). */
  setActive: (index: number) => void
  isActive: (index: number) => boolean
  /** Put DOM focus on the active row — the landing spot when focus leaves a field. */
  focusActive: () => void
  /**
   * `id` of the active row, for `aria-activedescendant` on whatever holds DOM
   * focus — the search field in `'virtual'` mode, the list container in
   * `'ambient'`. `undefined` while focus is `'roving'`, where the active row is
   * itself the focused element and there is nothing to point at.
   */
  activeDescendant: string | undefined
  /**
   * Arrows (per `orientation`), Home, End, Enter. Put it on the list container in
   * `'roving'` mode (row events bubble to it) or on the control that keeps focus
   * in `'virtual'` mode. An `'ambient'` list needs it only for Home / End.
   *
   * Skips an event a descendant already handled (`defaultPrevented`), which is
   * how a `ListItemButton` row keeps Enter for its own `onClick` instead of
   * firing both that and `onActivate`. Two lists sharing a container chain
   * through the same guard: call the one that should own Home / End first.
   */
  onKeyDown: (event: ReactKeyboardEvent) => void
  /** Spread on each row, in render order. */
  getItemProps: (index: number) => ListNavigationItemProps
}

/**
 * Keyboard navigation over a list: arrow movement, activate-on-Enter, and the
 * roving `tabIndex` that makes the list one tab stop instead of N.
 *
 * The hook owns the active index, keeps the active row scrolled into view, and —
 * in `'roving'` mode — focuses it, but only when a key moved it. Hover and a
 * consumer's `setActive` never steal focus from whatever holds it.
 *
 * Movement clamps at both ends — ↓ on the last row stays there. One rule, so the
 * queue rail, the search dialog and the select dialog cannot disagree about it,
 * and a worklist you go through front to back can't silently loop you back to the
 * top. Rows that render `aria-disabled` (a `SelectionRow` with `disabled`) are
 * stepped over, and Enter on one is inert.
 *
 * Only one element can hold DOM focus, so only one list on a page may be
 * `'roving'`. Everything else navigates on a highlight the focused element points
 * at through `activeDescendant`, which is what lets a `'vertical'` and a
 * `'horizontal'` list be live at the same time.
 */
export const useListNavigation = ({
  count,
  onActivate,
  focus = 'roving',
  orientation = 'vertical',
  enabled = true,
}: UseListNavigationOptions): ListNavigation => {
  const [index, setIndex] = useState(0)
  const items = useRef<(HTMLElement | null)[]>([])
  // Set only by this hook's own key handling — the effect below consumes it, so
  // a highlight moved by hover leaves DOM focus where the user put it.
  const takeFocus = useRef(false)
  const baseId = useId()

  const active = count === 0 ? 0 : Math.min(index, count - 1)
  const itemId = (i: number) => `${baseId}row-${i}`

  // Kept in a ref so an inline callback doesn't have to be memoized by consumers.
  const activateRef = useRef(onActivate)
  activateRef.current = onActivate

  useEffect(() => {
    const element = items.current[active]
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (takeFocus.current && focus === 'roving') element?.focus()
    takeFocus.current = false
  }, [active, focus])

  const move = (next: number) => {
    takeFocus.current = true
    setIndex(next)
  }

  const live = enabled && count > 0
  const { prev: prevKey, next: nextKey } = ARROWS[orientation]

  // A row the DOM reports as unavailable is skipped, so a decided transfer or an
  // ineligible loan can't be arrowed onto. Read off the rendered row rather than
  // from a second list of indexes, so `disabled` is declared once — on the row.
  const isDisabled = useCallback((i: number): boolean => {
    const element = items.current[i]
    return !!element && (element.getAttribute('aria-disabled') === 'true' || element.hasAttribute('disabled'))
  }, [])

  // First available row from `from` in `delta`'s direction. Stops at the end of the
  // list rather than coming round the other side, and returns `from` when there is
  // nothing available that way — so the highlight stays put instead of jumping.
  const seek = useCallback(
    (from: number, delta: number): number => {
      for (let next = from + delta; next >= 0 && next < count; next += delta) {
        if (!isDisabled(next)) return next
      }
      return from
    },
    [count, isDisabled],
  )

  const step = (delta: number) => move(seek(active, delta))

  // A list can render with its first row already disabled. Land on the next
  // available one rather than on a row Enter would refuse.
  useEffect(() => {
    if (!isDisabled(active)) return
    const forward = seek(active, 1)
    setIndex(forward === active ? seek(active, -1) : forward)
  }, [active, isDisabled, seek])

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (!live || event.defaultPrevented) return
    switch (event.key) {
      case nextKey:
        event.preventDefault()
        step(1)
        break
      case prevKey:
        event.preventDefault()
        step(-1)
        break
      case 'Home':
        event.preventDefault()
        move(seek(-1, 1))
        break
      case 'End':
        event.preventDefault()
        move(seek(count, -1))
        break
      case 'Enter':
        if (!activateRef.current || isDisabled(active)) return
        event.preventDefault()
        activateRef.current(active)
        break
      default:
        break
    }
  }

  // The registry already suppresses these while a field has focus (an arrow is a
  // bare key) and collapses every binding onto one window listener; what's left
  // is standing down for a surface that owns the arrows itself.
  const ambient = focus === 'ambient' && live
  const ambientOwns = (event: KeyboardEvent, selector: string) => {
    const surface = closestSurface(event, selector)
    if (!surface) return true
    const row = items.current.find(Boolean)
    return !!row && surface.contains(row)
  }

  useShortcut(
    { key: prevKey },
    (event) => {
      if (ambientOwns(event, OWNS_ARROWS)) step(-1)
    },
    { enabled: ambient },
  )
  useShortcut(
    { key: nextKey },
    (event) => {
      if (ambientOwns(event, OWNS_ARROWS)) step(1)
    },
    { enabled: ambient },
  )
  useShortcut(
    { key: 'Enter' },
    (event) => {
      if (closestSurface(event, OWNS_ENTER) || !ambientOwns(event, OWNS_ARROWS) || isDisabled(active)) return
      event.preventDefault()
      activateRef.current?.(active)
    },
    // Decided in the handler instead: the registry prevents the default before
    // dispatching, and an Enter this list turns out not to own must reach the
    // control that does.
    { enabled: ambient && !!onActivate, preventDefault: false },
  )

  return {
    active,
    setActive: setIndex,
    isActive: (i) => i === active,
    focusActive: () => items.current[active]?.focus(),
    activeDescendant: focus === 'roving' || count === 0 ? undefined : itemId(active),
    onKeyDown,
    getItemProps: (i) => ({
      id: itemId(i),
      ref: (element) => {
        items.current[i] = element
      },
      // Roving: the active row is the list's single tab stop. Otherwise focus
      // belongs to the driving control or nowhere at all, so Tab must not walk
      // into the rows.
      tabIndex: focus === 'roving' && i === active ? 0 : -1,
      // Clicking or tabbing to a row makes it the one the arrows continue from.
      onFocus: focus === 'roving' ? () => setIndex(i) : undefined,
    }),
  }
}
