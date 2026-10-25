import { useCallback, type MouseEvent } from 'react'
import { matchPath, parsePath, useNavigate } from 'react-router-dom'
import { currentHistoryIndex, getHistoryEntry } from './navHistory'

/** One candidate back destination. Kept structural so callers needn't import a component type. */
export interface HybridBackTarget {
  /**
   * A concrete path (`/merchants`) or a **route pattern** (`/credits/:programId/:id/worksheet`).
   * A pattern is matched with react-router's own matcher, so a parent whose URL carries ids
   * can be named without knowing them — and the link resolves to the concrete URL you came
   * from, not to the pattern.
   */
  to: string
  label?: string
}

/**
 * Match a recorded entry against a candidate's `to`, using the router's own primitives
 * end to end: `parsePath` splits the entry (a recorded URL, possibly with query/hash),
 * `matchPath` decides. That handles both shapes with no path parsing of our own — a
 * pattern with `:params` matches positionally, a path without them only matches itself.
 *
 * `end: true` keeps a parent from claiming its own children: `/credits` must not match
 * `/credits/123/worksheet`.
 *
 * Returns the match, whose `pathname` is the **concrete** path that matched — which is
 * the candidate itself for a literal, and the real URL for a pattern.
 */
const matchEntry = (entry: string | undefined, to: string) =>
  entry === undefined ? null : matchPath({ path: to, end: true }, parsePath(entry).pathname ?? '')

export interface HybridBack {
  /** The resolved parent path — render as the link's `href`. */
  href: string
  /** The resolved label of the matched (or default) target — `undefined` when the target carried none. */
  label: string | undefined
  /** Left-click handler implementing path-aware history back. */
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void
}

/**
 * "Hybrid back" for a control rendered as a real `<a href={to}>` (so
 * middle/cmd-click and "open in new tab" hit the static parent, and it's a
 * proper link for a11y).
 *
 * `target` is the default parent; `alternates` are the other parents the page
 * can be reached from. The active target is resolved at render against the
 * entry you came from (the PREVIOUS history entry): the first of
 * `[target, ...alternates]` whose path matches wins — its `label` is returned,
 * `href` becomes that entry's own URL, and a plain left click `navigate(-1)`s,
 * restoring it in full (e.g. a list's filters). With no match (deep link /
 * unknown referrer), the link resolves to `target` and a plain click follows it.
 *
 * A `to` may be a **route pattern** — `/credits/:programId/:id/worksheet` — matched
 * by react-router's `matchPath`. That is what lets a page name a parent whose URL
 * carries ids it has no way of knowing: the pattern decides *whether* you came from
 * there, and the recorded entry supplies *which* one — a pattern resolves `href` to
 * that entry's path, since a pattern is not itself navigable.
 *
 * - Modified or already-handled clicks (middle/ctrl/cmd/shift/alt) are always
 *   left alone — the browser follows the link in a new tab.
 *
 * Requires `<LocationHistoryTracker />` mounted once near the app root to record
 * the previous entry; without it there's no match, so back shows `target`'s
 * label and navigates to `target.to` (the correct parent — just no filter-state
 * restoration and no alternate-label selection).
 */
export const useHybridBack = (target: HybridBackTarget, alternates: HybridBackTarget[] = []): HybridBack => {
  const navigate = useNavigate()

  // Resolve at render so the visible label reflects where back will actually go.
  const idx = currentHistoryIndex()
  const previous = idx === undefined ? undefined : getHistoryEntry(idx - 1)
  const hit = [target, ...alternates]
    .map((candidate) => ({ candidate, match: matchEntry(previous, candidate.to) }))
    .find(({ match }) => match !== null)
  const matched = hit !== undefined
  // The matcher already resolved the concrete path — the candidate itself for a literal,
  // the real URL for a pattern (which is not navigable on its own). So the href is its
  // `pathname`, and neither case needs a special branch here.
  const href = hit?.match?.pathname ?? target.to
  const label = (hit?.candidate ?? target).label

  const onClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return

      if (matched) {
        event.preventDefault()
        navigate(-1)
      }
      // else: fall through — the underlying router link navigates to `href`.
    },
    [navigate, matched],
  )

  return { href, label, onClick }
}
