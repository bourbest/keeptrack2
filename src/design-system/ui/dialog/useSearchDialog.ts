import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  InternalDialogOptions,
  SearchDialogHandle,
  SearchDialogItem,
  SearchDialogOptions,
} from './types'
import { useDialogInstance } from './useDialog'

/**
 * `useDialog` preset for a command-palette page/record search: a search field
 * over a filtered, keyboard-navigable list (↑/↓ + Enter, Esc to dismiss). There
 * is no confirm/cancel footer — the search field *is* the header and picking a
 * row is the action. `open()` resolves the chosen item (the full `T`, so extra
 * fields like a route survive), or `null` on dismiss.
 *
 * The behavior — filtering, grouping, keyboard nav, focus-on-open — lives in the
 * shared host, so every search dialog is consistent. Pair it with a trigger and
 * a ⌘K shortcut at the call site (see `GlobalSearch`).
 */
export const useSearchDialog = <T extends SearchDialogItem>(
  options: SearchDialogOptions<T>,
): SearchDialogHandle<T> => {
  const { t } = useTranslation('global')
  const { items, placeholder, maxWidth } = options

  const internal = {
    // The search field replaces the title; nothing renders in the header slot.
    title: null,
    variant: 'search',
    fullWidth: true,
    maxWidth: maxWidth ?? 'xs',
    search: {
      items,
      placeholder: placeholder ?? t('search.placeholder'),
    },
  } as InternalDialogOptions<void, T>

  const { open, close, isOpen } = useDialogInstance<void, T>(internal)

  // A search dialog has no role and no open props — re-expose a bare `open()`.
  return useMemo<SearchDialogHandle<T>>(
    () => ({ open: () => open(), close, isOpen }),
    [open, close, isOpen],
  )
}
