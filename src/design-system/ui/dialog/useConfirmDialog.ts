import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useDialogInstance } from './useDialog'
import {
  ConfirmDialogOptions,
  DIALOG_MODES,
  DialogConfirmContext,
  DialogHandle,
  InternalDialogOptions,
} from './types'

/**
 * `useDialog` preset for confirmations and destructive actions. `open()`
 * resolves `true` when confirmed (and any `onConfirm` resolved), `false` when
 * cancelled / dismissed. With no `onConfirm` it's a pure confirmation gate.
 */
export const useConfirmDialog = <TOpenProps = void>(
  options: ConfirmDialogOptions<TOpenProps>,
): DialogHandle<TOpenProps, boolean> => {
  const { t } = useTranslation('global')
  const { message, mode = 'confirmation', onConfirm, confirmLabel, ...base } = options

  // `void` state: a confirmation gate declares no `useDialogState`.
  const internal: InternalDialogOptions<TOpenProps, boolean, void> = {
    ...base,
    // Confirmations are compact by default.
    maxWidth: base.maxWidth ?? 'xs',
    variant: 'plain',
    // The purpose drives the confirm tone (the host reads `mode`) + default label.
    mode,
    // A confirmation gate: Cancel / Confirm (Delete when `mode: 'destructive'`).
    confirmLabel: confirmLabel ?? t(DIALOG_MODES[mode].confirmLabelKey),
    cancelLabel: base.cancelLabel ?? t('dialog.cancel'),
    content: message ?? null,
    // Map the confirm handler's void/false outcome onto the boolean result:
    // anything that isn't an explicit `false` confirms (closes with `true`).
    onConfirm: (ctx: DialogConfirmContext<TOpenProps, boolean>) => {
      const result = onConfirm?.(ctx)
      if (result instanceof Promise) return result.then((value) => value !== false)
      return result !== false
    },
  }

  const handle = useDialogInstance<TOpenProps, boolean, void>(internal)

  // Cancel/dismiss settles the base handle with `null`; normalize to `false` so
  // the result is a plain boolean.
  const open = useCallback(
    (props?: Parameters<typeof handle.open>[0]) =>
      (handle.open as (p?: unknown) => Promise<boolean | null>)(props).then(
        (result) => result === true,
      ),
    [handle],
  )

  return { ...handle, open } as DialogHandle<TOpenProps, boolean>
}

/**
 * A confirm derivation preset for "discard unsaved changes?" prompts: destructive
 * styling with discard-specific default strings (`global:dialog.discard*` — the
 * cancel button reads "Back to editing"). Every option remains overridable.
 * `open()` resolves `true` to discard, `false` to keep editing.
 */
export const useConfirmDiscardDialog = <TOpenProps = void>(
  options?: Partial<ConfirmDialogOptions<TOpenProps>>,
): DialogHandle<TOpenProps, boolean> => {
  const { t } = useTranslation('global')
  const { title, message, confirmLabel, cancelLabel, ...rest } = options ?? {}

  return useConfirmDialog<TOpenProps>({
    mode: 'destructive',
    ...rest,
    title: title ?? t('dialog.discardTitle'),
    message: message ?? t('dialog.discardMessage'),
    confirmLabel: confirmLabel ?? t('dialog.discardConfirm'),
    cancelLabel: cancelLabel ?? t('dialog.discardCancel'),
  })
}

/**
 * A confirm derivation that forces a decision: cancel is hidden and implicit
 * dismissal is disabled, so the user must press confirm. `open()` resolves only
 * `true` (after any `onConfirm` resolves). For must-acknowledge flows.
 */
export const useRequiredConfirmDialog = <TOpenProps = void>(
  options: Omit<ConfirmDialogOptions<TOpenProps>, 'hideCancel'>,
): DialogHandle<TOpenProps, true> => {
  const handle = useConfirmDialog<TOpenProps>({
    ...options,
    hideCancel: true,
    disableDismiss: true,
  })
  return handle as unknown as DialogHandle<TOpenProps, true>
}
