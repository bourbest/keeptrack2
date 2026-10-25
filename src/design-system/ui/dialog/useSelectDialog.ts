import { useMemo } from 'react'
import type { FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import {
  DefaultSelectFilters,
  InternalDialogOptions,
  OpenInput,
  SelectDialogContentContext,
  SelectDialogHandle,
  SelectDialogInternalConfig,
  SelectDialogOptions,
  SelectDialogOptionsMultiple,
  SelectDialogOptionsSingle,
} from './types'
import { useDialogInstance } from './useDialog'

/**
 * `useDialog` preset for a backend-driven **picker**: a filter form (a single
 * search field by default, or a custom multi-input form) over an async,
 * selectable list, with a confirm/cancel footer. Unlike `useSearchDialog` — an
 * in-memory command palette where picking a row *is* the action — this fetches
 * as the filters change, tracks a (single or multiple) selection, and only
 * resolves when Confirm is pressed. `open()` resolves the chosen item(s), or
 * `null` on dismiss; pass `preselected` to open with rows already chosen.
 *
 * The data source is a **hook** returning a `useQuery`-shaped `{ data, isLoading }`
 * (like `DataGridPage.useData`), so `@ds/ui` needs no react-query dependency.
 */
export function useSelectDialog<T, TFilters extends FieldValues = DefaultSelectFilters>(
  options: SelectDialogOptionsMultiple<T, TFilters>,
): SelectDialogHandle<T[]>
export function useSelectDialog<T, TFilters extends FieldValues = DefaultSelectFilters>(
  options: SelectDialogOptionsSingle<T, TFilters>,
): SelectDialogHandle<T>
export function useSelectDialog<T, TFilters extends FieldValues = DefaultSelectFilters>(
  options: SelectDialogOptions<T, TFilters>,
): SelectDialogHandle<T | T[]> {
  const { t } = useTranslation('global')
  const {
    title,
    useData,
    getOptionId,
    getOptionLabel,
    getOptionSecondary,
    getOptionIcon,
    multiple = false,
    schema,
    filters,
    searchPlaceholder,
    debounceTime,
    confirmLabel,
    cancelLabel,
    maxWidth,
    fullWidth,
    disableDismiss,
    onError,
    onConfirm,
  } = options as SelectDialogOptionsBaseWithExtras<T, TFilters>

  // The single erasure of this dialog's generics (items → unknown, filters →
  // FieldValues). The host and body treat every select dialog uniformly; the
  // body only reads items through these accessors, so the casts are safe.
  const select: SelectDialogInternalConfig = {
    title,
    useData: useData as SelectDialogInternalConfig['useData'],
    getOptionId: getOptionId as SelectDialogInternalConfig['getOptionId'],
    getOptionLabel: getOptionLabel as SelectDialogInternalConfig['getOptionLabel'],
    getOptionSecondary: getOptionSecondary as SelectDialogInternalConfig['getOptionSecondary'],
    getOptionIcon: getOptionIcon as SelectDialogInternalConfig['getOptionIcon'],
    multiple,
    schema,
    filters: filters as SelectDialogInternalConfig['filters'],
    searchPlaceholder: searchPlaceholder ?? t('selectDialog.searchPlaceholder'),
    debounceTime: debounceTime ?? 400,
    confirmLabel: confirmLabel ?? t('selectDialog.confirm'),
    cancelLabel: cancelLabel ?? t('dialog.cancel'),
    onConfirm: onConfirm as SelectDialogInternalConfig['onConfirm'],
  }

  const internal = {
    // The body renders its own frame + title; nothing renders in the host slot.
    title: null,
    variant: 'select',
    fullWidth: fullWidth ?? true,
    maxWidth: maxWidth ?? 'sm',
    disableDismiss,
    onError,
    select,
  } as InternalDialogOptions<unknown, unknown>

  const { open, close, isOpen } = useDialogInstance<unknown, unknown>(internal)

  // Re-expose a `preselected`-taking opener (no form mode — a picker has no gate).
  return useMemo<SelectDialogHandle<T | T[]>>(
    () => ({
      open: (preselected?: T | T[]) =>
        open(preselected as OpenInput<unknown>) as Promise<T | T[] | null>,
      close,
      isOpen,
    }),
    [open, close, isOpen],
  )
}

// The union's shared fields plus the two members the union differs on, read once
// after collapsing the discriminated union — `multiple`/`onConfirm` are typed
// loosely here and re-narrowed by the host at call time.
type SelectDialogOptionsBaseWithExtras<T, TFilters extends FieldValues> = SelectDialogOptions<
  T,
  TFilters
> & {
  multiple?: boolean
  onConfirm?: (
    selection: T | T[],
    ctx: SelectDialogContentContext<TFilters>,
  ) => void | false | Promise<void | false>
}
