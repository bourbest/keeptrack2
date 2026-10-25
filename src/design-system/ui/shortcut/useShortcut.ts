import { useEffect, useRef } from 'react'
import { registerShortcut } from './registry'
import { eventSignature, shortcutSignature } from './signature'

/** A keyboard shortcut: a main key plus per-OS modifier booleans. */
export interface ShortcutDefinition {
  /** Main key, matched case-insensitively against `KeyboardEvent.key` (e.g. `'k'`, `'Enter'`, `'/'`). */
  key: string
  /** Primary modifier — `Ctrl` on Windows/Linux, `⌘` Command on macOS. */
  ctrl?: boolean
  /** `Alt` / `⌥` Option. */
  alt?: boolean
  /** `Shift` / `⇧`. */
  shift?: boolean
}

export interface UseShortcutOptions {
  /** Bind the listener only while `true`. Default `true`. */
  enabled?: boolean
  /** Call `preventDefault()` when the shortcut matches. Default `true`. */
  preventDefault?: boolean
}

/**
 * Whether a keyboard event matches a shortcut on the given platform. The primary
 * modifier maps to `metaKey` on macOS and `ctrlKey` elsewhere; every declared
 * modifier must be down and every undeclared one up (exact match). Exported for
 * testing — consumers use {@link useShortcut} / `Shortcut`.
 */
export const matches = (
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
  shortcut: ShortcutDefinition,
  mac: boolean,
): boolean => eventSignature(event, mac) === shortcutSignature(shortcut)

/**
 * Binds `callback` to a keyboard shortcut for the lifetime of the component, via
 * a shared registry: a single window listener dispatches to the bindings, and
 * only one binding per combo is active (a duplicate is warned about — see
 * {@link registerShortcut}). The shortcut is OS-aware (see {@link matches}); the
 * callback is kept in a ref so an inline function doesn't re-register each render.
 *
 * A shortcut with no `ctrl`/`alt` — `D`, `/`, `Shift`+`K` — is a bare key, and
 * bare keys are typing: the registry suppresses them while an input, textarea,
 * select or contenteditable has focus, and lets Escape blur that field so they
 * work again. A `ctrl`/`alt` binding fires from inside a field as usual.
 */
export const useShortcut = (
  shortcut: ShortcutDefinition,
  callback: (event: KeyboardEvent) => void,
  options: UseShortcutOptions = {},
): void => {
  const { enabled = true, preventDefault = true } = options
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  const { key, ctrl, alt, shift } = shortcut
  useEffect(() => {
    if (!enabled) return
    return registerShortcut({
      shortcut: { key, ctrl, alt, shift },
      handler: (event) => callbackRef.current(event),
      preventDefault,
    })
  }, [enabled, preventDefault, key, ctrl, alt, shift])
}
