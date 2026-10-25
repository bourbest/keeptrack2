import { useCallback, useEffect, useRef, useState } from 'react'
import { AnyError } from '../error'
import { DialogPhase, OpenInput, SubmitOutcome } from './types'

interface UseDialogLifecycleParams<TResult> {
  /** The value or thunk passed to `open()`. */
  openInput: OpenInput<unknown>
  /** Suppress backdrop/Escape dismissal. */
  disableDismiss?: boolean
  /** Resolve the `open()` deferred — called after the exit transition. */
  resolve: (result: TResult | null) => void
  /** Remove this instance from the provider stack — called after exit. */
  remove: () => void
}

export interface DialogLifecycle<TResult> {
  /** MUI `<Dialog open>` — flips to false to animate out. */
  open: boolean
  /** Body phase: loading (thunk resolving) / open / loadError. */
  phase: DialogPhase
  /** Snapshotted open-time props (undefined while a thunk is loading). */
  props: unknown
  /**
   * True while a confirm / run promise is in flight. Named `confirming` because
   * the engine's primary action is Confirm; `useFormDialog` relabels it
   * `submitting` in its content context.
   */
  confirming: boolean
  /** Raw error from the last lifecycle action (or a load rejection). */
  error: AnyError
  /** Run an action through the busy/error/close machinery. No-op while confirming. */
  run: (action: () => SubmitOutcome<TResult>) => void
  /** Close + remember the result to resolve with after the exit transition. */
  close: (result?: TResult | null) => void
  /** Backdrop/Escape handler — respects `disableDismiss` and `confirming`. */
  dismiss: () => void
  /** Wire to the Dialog transition's `onExited`: settle + unmount. */
  handleExited: () => void
}

/**
 * The per-instance open/close/submit state machine. MUI/JSX-free (it only
 * stores the `onError` return as an opaque value), so it stays unit-testable.
 * One of these lives inside each mounted `DialogHost`.
 */
export const useDialogLifecycle = <TResult>({
  openInput,
  disableDismiss,
  resolve,
  remove,
}: UseDialogLifecycleParams<TResult>): DialogLifecycle<TResult> => {
  const isThunk = typeof openInput === 'function'

  const [open, setOpen] = useState(true)
  const [phase, setPhase] = useState<DialogPhase>(isThunk ? 'loading' : 'open')
  const [props, setProps] = useState<unknown>(isThunk ? undefined : openInput)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<AnyError>(undefined)

  // Refs keep the latest callbacks without re-running effects / re-creating run.
  const confirmingRef = useRef(false)
  const pendingResultRef = useRef<TResult | null>(null)
  const resolveRef = useRef(resolve)
  resolveRef.current = resolve
  const removeRef = useRef(remove)
  removeRef.current = remove
  const disableDismissRef = useRef(disableDismiss)
  disableDismissRef.current = disableDismiss

  const close = useCallback((result?: TResult | null) => {
    pendingResultRef.current = result ?? null
    setOpen(false)
  }, [])

  // Record an error; the host's `ErrorOutcome` decides how it surfaces.
  const captureError = useCallback((reason: unknown) => {
    setError(reason as AnyError)
  }, [])

  // Open-then-load: resolve the thunk once, then render the real body.
  useEffect(() => {
    if (!isThunk) return
    let active = true
    Promise.resolve((openInput as () => Promise<unknown>)()).then(
      (resolved) => {
        if (!active) return
        setProps(resolved)
        setPhase('open')
      },
      (reason: unknown) => {
        if (!active) return
        captureError(reason)
        setPhase('loadError')
      },
    )
    return () => {
      active = false
    }
    // Run once on mount — openInput is snapshotted at open time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = useCallback(
    (action: () => SubmitOutcome<TResult>) => {
      if (confirmingRef.current) return
      // Clear any prior error on a fresh attempt.
      setError(undefined)

      let outcome: SubmitOutcome<TResult>
      try {
        outcome = action()
      } catch (reason) {
        captureError(reason)
        return
      }

      if (outcome instanceof Promise) {
        confirmingRef.current = true
        setConfirming(true)
        outcome.then(
          (value) => {
            confirmingRef.current = false
            setConfirming(false)
            if (value !== false) close(value)
          },
          (reason: unknown) => {
            confirmingRef.current = false
            setConfirming(false)
            captureError(reason)
          },
        )
      } else if (outcome !== false) {
        close(outcome)
      }
    },
    [close, captureError],
  )

  const dismiss = useCallback(() => {
    if (confirmingRef.current || disableDismissRef.current) return
    close(null)
  }, [close])

  const handleExited = useCallback(() => {
    resolveRef.current(pendingResultRef.current)
    removeRef.current()
  }, [])

  return { open, phase, props, confirming, error, run, close, dismiss, handleExited }
}
