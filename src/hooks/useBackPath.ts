import { useLocation } from 'react-router'

/** Location state of a link to a page that has a "back" button: the page to go back to. */
export interface FromState {
  /** Path and search of the calling page, filters included. */
  from: string
  /** The calling page's own location state, given back to it on return: its own "back" survives the round trip. */
  state?: unknown
}

const isFromState = (state: unknown): state is FromState =>
  typeof (state as Partial<FromState> | null)?.from === 'string'

/** The `state` of a link whose target must come back here: `<Button href={…} state={fromHere}>`. */
export const useFromHere = (): FromState => {
  const location = useLocation()
  const state: unknown = location.state
  return { from: location.pathname + location.search, state }
}

/**
 * Where this page's "back" goes: the `from` set by the calling page, `fallback` after a direct link or a new tab.
 * `backState` goes on the back link or navigation, so the caller gets its own state back (tab → document → tab, the
 * tab's "back" still works). `fromState` is the received state, to forward when this page hands over to another
 * (edit → detail).
 */
export const useBackPath = (fallback: string) => {
  const state: unknown = useLocation().state
  const fromState = isFromState(state) ? state : undefined
  return { backPath: fromState?.from ?? fallback, backState: fromState?.state, fromState }
}
