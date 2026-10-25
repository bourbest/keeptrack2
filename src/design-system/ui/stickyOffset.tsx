import { createContext, useContext, type ReactNode } from 'react'

const StickyOffsetContext = createContext(0)

export interface StickyOffsetProviderProps {
  /**
   * Height in px of the app's fixed chrome — app bar plus any system banners.
   * Anything sticking to the viewport top sits below it.
   */
  offset: number
  children: ReactNode
}

/**
 * Publishes the height of the app's fixed chrome so components that stick to
 * the viewport top — a grid's toolbar and header row — sit below it without
 * each one being told the number.
 *
 * The app shell is the only thing that knows the real height, and it changes:
 * a banner appears, the bar wraps on a narrow viewport. A consumer summing
 * constants (`APP_HEADER_HEIGHT + (banner ? BANNER_HEIGHT : 0)`) is wrong by
 * construction — it is a static description of something dynamic. Measure it
 * in the shell and publish it here instead.
 *
 * @example
 * ```tsx
 * const [chrome, setChrome] = useState(0)
 * useLayoutEffect(() => setChrome(barRef.current?.offsetHeight ?? 0), [banner])
 * return <StickyOffsetProvider offset={chrome}>{children}</StickyOffsetProvider>
 * ```
 */
export const StickyOffsetProvider = ({ offset, children }: StickyOffsetProviderProps) => (
  <StickyOffsetContext.Provider value={offset}>{children}</StickyOffsetContext.Provider>
)

/** The published fixed-chrome height, or `0` when no shell publishes one. */
export const useStickyOffset = (): number => useContext(StickyOffsetContext)
