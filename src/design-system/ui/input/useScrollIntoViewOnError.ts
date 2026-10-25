import { useCallback, useEffect, useId, useRef, type Ref, type RefCallback } from 'react'

/**
 * Auto-scroll-to-error coordination for the `Controlled*` inputs.
 *
 * Each field registers itself in a module-level store (no React context — usage
 * stays a single hook call) keyed by a `useId()` so it is unique across arrays
 * and multiple mounted forms. When fields flip into error they are batched and,
 * on the next animation frame, only the **topmost** one is scrolled into view —
 * so a submit that invalidates ten fields at once produces one smooth scroll to
 * the first error instead of ten fighting for the viewport.
 *
 * Passing the form's `submitCount` (from `useController`'s `formState`) also
 * re-registers an already-erroring field on every submit attempt — so clicking
 * Submit again scrolls back to the first error, not just on the initial
 * valid→invalid flip. `submitCount` is per-form, so one form's submit never
 * pulls the viewport to another form's errors.
 *
 * The form decides *when* errors appear (on blur, and on every change once
 * submitted); this hook does no gating of its own.
 *
 * The store factory and pure helpers are exported for unit testing; only the
 * hook is re-exported from the package index.
 */

export interface ScrollEntry {
  current: HTMLElement | null
}

/**
 * True when focus sits in a control the user is actively typing/selecting into.
 * Used to suppress scrolling: yanking the viewport to a *different* field while
 * the user edits one is hostile. A focused `<button>` (e.g. clicking Submit) is
 * not "editing", so submit-triggered validation still scrolls to the first error.
 */
export const isEditableElement = (el: Element | null): boolean => {
  if (!el) return false
  if ((el as HTMLElement).isContentEditable) return true
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * Skip fields that are loaded but cannot be brought into view: a field inside a
 * closed tab / collapsed panel (`display: none`, `content-visibility: hidden`,
 * detached) has nothing to scroll to and would otherwise win the "topmost"
 * comparison with a bogus `top: 0`.
 */
export const isElementVisible = (el: HTMLElement): boolean => {
  if (typeof el.checkVisibility === 'function') return el.checkVisibility()
  return el.getClientRects().length > 0
}

/**
 * True when the element is *fully* within the vertical viewport — top at or
 * below the top edge and bottom at or above the viewport's bottom. A fully
 * visible field needs no scroll; one clipped at either edge still does.
 */
export const isElementInView = (el: HTMLElement, viewportHeight: number): boolean => {
  const { top, bottom } = el.getBoundingClientRect()
  return top >= 0 && bottom <= viewportHeight
}

/**
 * The whole scroll decision as a pure function — returns the single element to
 * scroll into view, or `null` when nothing should scroll:
 * - `null` while the user is editing a field (don't yank the viewport),
 * - hidden / non-displayable fields are ignored,
 * - of what remains, the topmost on the page (smallest bounding-rect `top`),
 * - `null` again when that topmost target is already fully in view — no point
 *   re-centering an error the user can already see.
 *
 * `viewportHeight` defaults to `Infinity`, which disables the already-in-view
 * gate (nothing is ever "fully in view"), preserving the always-scroll behavior
 * for callers that don't supply a height.
 */
export const pickScrollTarget = (
  elements: readonly (HTMLElement | null | undefined)[],
  activeElement: Element | null,
  viewportHeight = Infinity,
): HTMLElement | null => {
  if (isEditableElement(activeElement)) return null
  const target = elements.reduce<HTMLElement | null>((top, el) => {
    if (!el || !isElementVisible(el)) return top
    return !top || el.getBoundingClientRect().top < top.getBoundingClientRect().top ? el : top
  }, null)
  if (target && Number.isFinite(viewportHeight) && isElementInView(target, viewportHeight)) return null
  return target
}

export interface ScrollIntoViewOnErrorStore {
  register: (id: string, entry: ScrollEntry) => void
  unregister: (id: string) => void
  /** Resolve the current batch and scroll. Normally driven by the scheduler. */
  flush: () => void
  /** Test seam: number of fields awaiting the next flush. */
  pendingCount: () => number
}

export interface ScrollStoreDeps {
  scrollIntoView?: (el: HTMLElement) => void
  getActiveElement?: () => Element | null
  /** Viewport height used to decide whether the target is already fully in view. */
  getViewportHeight?: () => number
  /** Defers `flush` so a same-tick batch of registrations coalesces into one scroll. */
  schedule?: (cb: () => void) => void
}

export const createScrollIntoViewOnErrorStore = (deps: ScrollStoreDeps = {}): ScrollIntoViewOnErrorStore => {
  const scrollIntoView =
    deps.scrollIntoView ?? ((el: HTMLElement) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  const getActiveElement =
    deps.getActiveElement ?? (() => (typeof document === 'undefined' ? null : document.activeElement))
  const getViewportHeight =
    deps.getViewportHeight ?? (() => (typeof window === 'undefined' ? Infinity : window.innerHeight))
  const schedule = deps.schedule ?? ((cb: () => void) => void requestAnimationFrame(cb))

  const registered = new Map<string, ScrollEntry>()
  const pendingIds = new Set<string>()
  let scheduled = false

  const flush = (): void => {
    scheduled = false
    const ids = [...pendingIds]
    pendingIds.clear()
    const elements = ids.map((id) => registered.get(id)?.current)
    const target = pickScrollTarget(elements, getActiveElement(), getViewportHeight())
    if (target) scrollIntoView(target)
  }

  const scheduleFlush = (): void => {
    if (scheduled) return
    scheduled = true
    schedule(flush)
  }

  return {
    register(id, entry) {
      registered.set(id, entry)
      pendingIds.add(id)
      scheduleFlush()
    },
    unregister(id) {
      registered.delete(id)
      pendingIds.delete(id)
    },
    flush,
    pendingCount: () => pendingIds.size,
  }
}

// The singleton the hook uses — shared across every Controlled* field so the
// "scroll only the topmost" batching spans the whole page.
const defaultStore = createScrollIntoViewOnErrorStore()

const assignRef = <T>(ref: Ref<T> | undefined, value: T | null): void => {
  if (typeof ref === 'function') ref(value)
  else if (ref) (ref as { current: T | null }).current = value
}

/**
 * Returns a callback ref to spread onto the input's root element. Pass the
 * `fieldState.invalid` flag from `useController` as `hasError`, and forward the
 * RHF `field.ref` as `fieldRef` so both land on the same node. Pass
 * `formState.submitCount` as `submitCount` so a still-erroring field scrolls
 * again on each submit, not only when it first becomes invalid.
 *
 * @example
 *   const {
 *     field: { ref: fieldRef, ...field },
 *     fieldState: { invalid },
 *     formState: { submitCount },
 *   } = useController(...)
 *   const ref = useScrollIntoViewOnError(invalid, fieldRef, submitCount)
 *   return <TextField {...field} ref={ref} error={invalid} />
 */
export const useScrollIntoViewOnError = <T extends HTMLElement = HTMLElement>(
  hasError: boolean,
  fieldRef?: Ref<T>,
  // The form's `formState.submitCount`. Re-runs the registration effect on each
  // submit so an already-invalid field re-enters the scroll batch. Omit and the
  // hook only reacts to the error flipping on.
  submitCount?: number,
  // Internal seam: override the coordination store in tests.
  store: ScrollIntoViewOnErrorStore = defaultStore,
): RefCallback<T> => {
  const id = useId()
  const elementRef = useRef<T | null>(null)

  // Keep the latest fieldRef without churning the returned callback's identity.
  const fieldRefStore = useRef(fieldRef)
  fieldRefStore.current = fieldRef

  useEffect(() => {
    if (hasError) store.register(id, elementRef)
    else store.unregister(id)
    // `submitCount` is intentionally a dependency: a fresh submit re-registers
    // an already-erroring field so it re-enters the batch and scrolls again.
  }, [hasError, submitCount, id, store])

  // Always release the slot when the field leaves the DOM.
  useEffect(() => () => store.unregister(id), [id, store])

  return useCallback((node: T | null) => {
    elementRef.current = node
    assignRef(fieldRefStore.current, node)
  }, [])
}
