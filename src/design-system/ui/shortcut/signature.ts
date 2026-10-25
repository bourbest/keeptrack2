import type { ShortcutDefinition } from './useShortcut'

// A shortcut and a key event are "the same" iff they produce the same signature:
// the exact set of modifiers held (primary/alt/shift) plus the lowercased key.
// Encoding both the same way is the single source of truth for matching and for
// the duplicate registry — see `registry.ts`.

/** Stable key for a shortcut definition, independent of key casing. */
export const shortcutSignature = (shortcut: ShortcutDefinition): string =>
  `${shortcut.ctrl ? 'C' : ''}${shortcut.alt ? 'A' : ''}${shortcut.shift ? 'S' : ''}:${shortcut.key.toLowerCase()}`

/**
 * Signature of a key event on the given platform — the primary modifier reads
 * from `metaKey` on macOS and `ctrlKey` elsewhere.
 */
export const eventSignature = (
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>,
  mac: boolean,
): string => {
  const primary = mac ? event.metaKey : event.ctrlKey
  return `${primary ? 'C' : ''}${event.altKey ? 'A' : ''}${event.shiftKey ? 'S' : ''}:${event.key.toLowerCase()}`
}
