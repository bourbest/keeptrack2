/** Path-aware history helpers for the "hybrid back" navigation pattern. */

/** The pathname portion of a URL-ish string (query string and hash stripped). */
const pathnameOf = (urlOrPath: string): string => urlOrPath.split('#')[0].split('?')[0]

/**
 * Whether the previous history entry points at the same PATH as the back target
 * (query string and hash ignored).
 *
 * - `true`  → a back affordance should `navigate(-1)`, restoring the previous
 *   entry's full URL (e.g. a list's filters / pagination / sort).
 * - `false` → it should navigate to `backTarget` directly (the semantic parent).
 *
 * `previousEntry` is `undefined` when nothing is recorded (deep link, shared
 * link, fresh tab, no in-app history) → returns `false`.
 */
export const isSameHistoryPath = (previousEntry: string | undefined, backTarget: string): boolean =>
  previousEntry !== undefined && pathnameOf(previousEntry) === pathnameOf(backTarget)
