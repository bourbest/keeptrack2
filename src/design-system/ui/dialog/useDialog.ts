import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormMode } from '../components/Form'
import { useOptionalErrorContext } from '../error/ErrorProvider'
import { useDialogContext } from './DialogProvider'
import {
  DialogDescriptor,
  DialogHandle,
  DialogInstance,
  DialogOptions,
  InternalDialogOptions,
  OpenInput,
} from './types'

/**
 * The shared, mode-aware opener handle. `open` takes an optional form `mode` so
 * `useFormDialog` can pass the `create` / `edit` intent through to the host;
 * `useDialog` / `useConfirmDialog` call it without one and re-expose `open`
 * via the public `DialogHandle` (which has no mode param).
 */
export interface DialogInstanceHandle<TOpenProps, TResult> {
  open: (props?: OpenInput<TOpenProps>, mode?: FormMode) => Promise<TResult | null>
  close: () => void
  isOpen: boolean
}

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

// A promise whose resolver is exposed and guarded against settling twice (the
// host resolves on close; the owner-unmount cleanup may also resolve with null).
const createDeferred = <T>(): Deferred<T> => {
  let resolve!: (value: T) => void
  let settled = false
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return {
    promise,
    resolve: (value) => {
      if (settled) return
      settled = true
      resolve(value)
    },
  }
}

/**
 * Shared registration + imperative-handle logic behind every dialog kind.
 * Registers the (always-current) options with the provider and returns the
 * handle; `open()` pushes an instance, `close()` requests a graceful close, and
 * an unmount-cleanup effect force-removes an orphaned instance.
 */
export const useDialogInstance = <TOpenProps, TResult, TState = unknown>(
  internalOptions: InternalDialogOptions<TOpenProps, TResult, TState>,
): DialogInstanceHandle<TOpenProps, TResult> => {
  const ctx = useDialogContext()

  // The single erasure of this dialog's generics. The hook hands us a fully
  // type-checked `InternalDialogOptions<TOpenProps, TResult>`; the provider
  // stack and the non-generic host can only hold the erased `<unknown, unknown>`
  // form, so we collapse it here, once, with a same-shape `as` (not a blanket
  // `as unknown as`). The host re-narrows when it invokes a callback.
  const erased = internalOptions as InternalDialogOptions

  // The host reads these on each of its own renders, so content callbacks need
  // not be memoized by the consumer.
  const optionsRef = useRef(erased)
  optionsRef.current = erased

  // Capture the app `ErrorProvider` context HERE, at the opener's call site — it
  // sits under the provider, whereas the host (rendered by `DialogProvider`)
  // does not. The host re-provides this so dialog-content errors resolve through
  // the same registry / `present` as the rest of the app (see `DialogDescriptor`).
  const errorContext = useOptionalErrorContext()
  const errorContextRef = useRef(errorContext)
  errorContextRef.current = errorContext

  // Stable for the lifetime of the hook.
  const descriptor = useMemo<DialogDescriptor>(
    () => ({ optionsRef, errorContextRef }),
    [optionsRef, errorContextRef],
  )
  const current = useRef<{ instance: DialogInstance; deferred: Deferred<TResult | null> } | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  // Open the dialog and return a promise that settles when it has fully closed
  // (after the exit animation): the confirmed result, or `null` on cancel /
  // dismiss. The flow:
  //   1. If an instance is already live, return its in-flight promise — one
  //      logical dialog per handle, never a stacked duplicate.
  //      It's a defense in case a component calls open twice on the same dialog.
  //   2. Create a deferred whose `resolve` is handed to the instance; the host
  //      calls it (via the instance) with the result once the close animation
  //      finishes, which is what fulfils the returned promise.
  //   3. Push the instance onto the provider stack (`ctx.push`) — this mounts a
  //      fresh `DialogHost`, snapshotting `props` (a value, or a thunk for
  //      open-then-load). Mount-on-open is what makes `defaultValues` / queries
  //      run at open time.
  //   4. Track the instance in `current` and flip `isOpen` true; clear both when
  //      the deferred settles so the handle reflects the closed state and a
  //      later `open()` can start a new instance.
  const open = useCallback(
    (props?: OpenInput<TOpenProps>, mode?: FormMode): Promise<TResult | null> => {
      if (current.current) return current.current.deferred.promise

      const deferred = createDeferred<TResult | null>()
      const instance = ctx.push(
        descriptor,
        props as OpenInput<unknown>,
        deferred.resolve as (result: unknown) => void,
        mode,
      )
      current.current = { instance, deferred }
      setIsOpen(true)
      void deferred.promise.then(() => {
        current.current = null
        setIsOpen(false)
      })
      return deferred.promise
    },
    [ctx, descriptor],
  )

  const close = useCallback(() => {
    current.current?.instance.requestClose?.()
  }, [])

  // Owner-unmount defense: if the component that declared the dialog unmounts
  // while it's open, force-remove the instance (skip the exit transition) and
  // settle any awaiter with null instead of leaving it hanging.
  useEffect(
    () => () => {
      const cur = current.current
      if (!cur) return
      cur.deferred.resolve(null)
      ctx.remove(cur.instance.instanceId)
    },
    [ctx],
  )

  return useMemo(() => ({ open, close, isOpen }), [open, close, isOpen])
}

/**
 * The base dialog hook. Declared at a call site; returns an imperative handle.
 * `useFormDialog` and `useConfirmDialog` are thin derivations of this.
 */
export const useDialog = <TOpenProps = void, TResult = void, TState = void>(
  options: DialogOptions<TOpenProps, TResult, TState>,
): DialogHandle<TOpenProps, TResult> => {
  const { t } = useTranslation('global')
  // A plain dialog acknowledges/dismisses: OK / Close by default.
  const { open, close, isOpen } = useDialogInstance<TOpenProps, TResult, TState>({
    ...options,
    variant: 'plain',
    confirmLabel: options.confirmLabel ?? t('dialog.ok'),
    cancelLabel: options.cancelLabel ?? t('dialog.close'),
  })
  // Re-expose the mode-aware opener as the public `open` (no mode — a plain
  // dialog has no form gate).
  return useMemo(
    () => ({ open: open as DialogHandle<TOpenProps, TResult>['open'], close, isOpen }),
    [open, close, isOpen],
  )
}
