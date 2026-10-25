import { createContext } from 'react'

/**
 * The single pinned page-action slot exposed by `PageActionRegion`. A form opts
 * into it through `FormContainer`'s `pageActions`; the region owns placement.
 */
export interface PageActionSlot {
  /** Portal target for the pinned action row. `null` until the footer node attaches. */
  node: HTMLElement | null
  /** Acquire the single slot. Returns `false` (and logs) when it's already claimed. */
  claim: () => boolean
  /** Release the slot — called when the claiming form unmounts. */
  release: () => void
}

/**
 * `null` when there is no `PageActionRegion` ancestor (i.e. no dashboard shell).
 * Consumers read that as "page actions unavailable here" and fall back to an
 * inline action row rather than throwing — a `FormContainer` stays usable outside
 * the shell — so this context intentionally has no throw-on-missing hook.
 */
export const PageActionContext = createContext<PageActionSlot | null>(null)
