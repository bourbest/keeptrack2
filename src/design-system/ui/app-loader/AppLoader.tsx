import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AppInitStoreContext } from './context'
import { createAppInitStore } from './store'

// Identity of the internal bootstrap task. Seeded so the pending count is never
// spuriously zero on the first commit (before descendants register) and so an app
// with no init tasks still keeps the splash for one frame. Constant is safe: the
// store is private to this <AppLoader> instance.
const BOOTSTRAP_ID = 'app-loader:bootstrap'

// The single loading visual is the **boot splash** — pure HTML/CSS authored in the
// app's `index.html` as a sibling of `#root`, so it paints on the first HTML parse,
// long before the React bundle has downloaded and run. `<AppLoader>` owns only its
// *visibility*: it toggles the hide class so the same node covers the app from first
// paint through post-mount init, fades out once no init task is pending, and fades
// back in if a task re-pends. One element for the whole bootstrap ⇒ no handoff, no
// flash. The node stays in the DOM (inert while hidden) so a later re-pend can
// re-show it. See the snippet documented in the playground ("App loading"); these
// constants mirror it.
const BOOT_SPLASH_ID = 'app-boot-splash'
const BOOT_SPLASH_HIDE_CLASS = 'app-boot-splash--hide'
// Stamped by the snippet's own inline script when the splash paints — long before this
// component exists. Anchoring `minDisplay` to it instead of to mount means the bundle's
// download and parse count toward the minimum, so a slow boot waits no extra time.
const BOOT_SPLASH_STARTED_AT = 'data-started-at'

const DEFAULT_HIDE_DELAY = 250
const DEFAULT_TIMEOUT = 15_000
// Minimum time the splash stays up, measured from the splash's own paint — long enough
// for its reveal (logos bloom in, the seam grows, the tagline settles) to play in full.
const DEFAULT_MIN_DISPLAY = 2500

// Falls back to now (i.e. mount) when the stamp is missing: an app on an older snippet,
// or none at all.
const readSplashStartedAt = () => {
  const raw = document.getElementById(BOOT_SPLASH_ID)?.getAttribute(BOOT_SPLASH_STARTED_AT)
  const at = raw ? Number(raw) : NaN
  return Number.isFinite(at) ? at : Date.now()
}

export interface AppLoaderProps {
  /**
   * Trailing debounce before hiding, in ms. The boot splash hides only after the
   * pending-task count has stayed at zero for this long. Default: 250.
   * Prevents flicker and absorbs the gap between nested gating providers.
   */
  hideDelay?: number
  /**
   * Safety valve. If init tasks are still pending after this many ms, lift the
   * splash anyway and `console.warn` the labels still pending — so a hung query
   * can't trap the user behind the splash forever. Default: 15000 (15s). Pass
   * `Infinity` to opt out and wait indefinitely.
   */
  timeout?: number
  /**
   * Minimum time (ms) the splash stays up, measured from the moment the boot splash
   * *painted* (its inline script stamps that), not from React mount — so the reveal
   * plays out on a fast boot without adding any wait to a slow one, where the bundle
   * alone has already outlasted it. Default 2500 — sized to the branded snippet's
   * reveal. Set to 0 to hide as soon as init is done.
   */
  minDisplay?: number
  children: ReactNode
}

/**
 * The top-most init provider. Always renders `children` (so the providers beneath
 * it mount and start their work) and keeps the `index.html` **boot splash** up
 * while any init task is pending, hiding it once every task reports ready (and
 * fading it back in if a task re-pends). Sits above every init provider it should
 * wait for.
 *
 * There is intentionally **no** React-rendered splash and no `splash` override:
 * the loading visual is the pre-React boot splash the app pastes into its own
 * `index.html` (see the playground's "App loading" page). The app picks the brand
 * version — iFinance, Iceberg Finance, or co-branded — and sets its app-name
 * subtitle there; the caption is localized by a tiny inline script that reads the
 * language @ds/core stored in localStorage, so nothing needs the bundle to render.
 * If no boot splash node is present, the visibility toggle is a safe no-op — the
 * app simply gets no splash.
 */
const AppLoader = ({
  hideDelay = DEFAULT_HIDE_DELAY,
  timeout = DEFAULT_TIMEOUT,
  minDisplay = DEFAULT_MIN_DISPLAY,
  children,
}: AppLoaderProps) => {
  // One store per AppLoader instance, seeded with the bootstrap task so the first
  // render already reports pending (see BOOTSTRAP_ID).
  const store = useMemo(() => {
    const s = createAppInitStore()
    s.set(BOOTSTRAP_ID, true, 'bootstrap')
    return s
  }, [])

  const pending = useSyncExternalStore(store.subscribe, store.isAnyPending, store.isAnyPending)

  const [show, setShow] = useState(true)
  // Terminal once the timeout fires: the splash lifts and does not re-show, so a
  // never-resolving task can't trap the user even if it later flips again.
  const [timedOut, setTimedOut] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Read once, at mount — the stamp can't change afterwards.
  const [startedAt] = useState(readSplashStartedAt)

  // Clear the bootstrap task post-paint. Child effects run before parent effects,
  // so every directly-mounted init provider has already registered its task by now;
  // the count won't drop to zero between the two.
  useEffect(() => {
    store.set(BOOTSTRAP_ID, false)
  }, [store])

  // Debounced show/hide. Pending → show immediately and cancel any hide; idle →
  // hide after `hideDelay`, which absorbs the single-frame gap between a nested
  // gating provider clearing and its child registering.
  useEffect(() => {
    if (timedOut) return
    if (pending) {
      if (hideTimer.current) clearTimeout(hideTimer.current)
      hideTimer.current = undefined
      setShow(true)
      return
    }
    // Idle: hide after the debounce, but never before the splash has been up for
    // `minDisplay` — usually already spent by the time the bundle has booted.
    const wait = Math.max(hideDelay, minDisplay - (Date.now() - startedAt))
    hideTimer.current = setTimeout(() => setShow(false), wait)
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [pending, hideDelay, minDisplay, startedAt, timedOut])

  // Safety valve, measured from mount. On expiry, lift the splash and warn with
  // the still-pending labels — a hung task lifting the splash is a real
  // misconfiguration worth surfacing, in dev and prod alike.
  useEffect(() => {
    if (timeout === Infinity) return
    const t = setTimeout(() => {
      if (!store.isAnyPending()) return
      console.warn(
        `[AppLoader] init still pending after ${timeout}ms; lifting the splash. ` +
          `Pending: ${store.pendingLabels().join(', ')}`,
      )
      setTimedOut(true)
      setShow(false)
    }, timeout)
    return () => clearTimeout(t)
  }, [timeout, store])

  // Drive the static boot splash node by toggling the hide class: shown → visible,
  // hidden → fade out (the CSS handles the transition and, once faded, drops it from
  // the a11y tree / pointer events). The node is never removed, so a task re-pending
  // fades it back in. No node (app didn't adopt the snippet) ⇒ no-op.
  useEffect(() => {
    document.getElementById(BOOT_SPLASH_ID)?.classList.toggle(BOOT_SPLASH_HIDE_CLASS, !show)
  }, [show])

  // Lock body scroll while the boot splash covers the tree; restore on hide. Only
  // relevant when the splash node exists.
  useEffect(() => {
    if (!show || !document.getElementById(BOOT_SPLASH_ID)) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [show])

  return <AppInitStoreContext.Provider value={store}>{children}</AppInitStoreContext.Provider>
}

export default AppLoader
