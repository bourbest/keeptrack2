import {
  ArrowBigUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Command,
  CornerDownLeft,
  Delete,
  Option,
  type LucideIcon,
} from 'lucide-react'
import type { ShortcutDefinition } from './useShortcut'

/**
 * A single display token for a shortcut cap. `label` is the text form — it's the
 * React key, the accessible name, and the console/fallback representation. When
 * `icon` is set the cap renders that lucide glyph in place of the text, for keys
 * that read better as a symbol than as their event name (the return key, arrows,
 * backspace, and the macOS ⌘/⌥/⇧ modifiers).
 */
export interface KeyToken {
  label: string
  icon?: LucideIcon
}

// Main keys that display as something other than the raw `KeyboardEvent.key` name:
// a lucide glyph where the symbol reads better, a friendlier label otherwise.
// Keyed by the lowercased key, so it applies on every platform — and so a live
// binding and a `displayOnly` cap written from the same real key name
// (`'ArrowLeft'`, `'Escape'`) always render identically.
const KEY_DISPLAY: Partial<Record<string, KeyToken>> = {
  enter: { label: 'Enter', icon: CornerDownLeft },
  arrowup: { label: 'Up arrow', icon: ArrowUp },
  arrowdown: { label: 'Down arrow', icon: ArrowDown },
  arrowleft: { label: 'Left arrow', icon: ArrowLeft },
  arrowright: { label: 'Right arrow', icon: ArrowRight },
  backspace: { label: 'Backspace', icon: Delete },
  escape: { label: 'Esc' },
  ' ': { label: 'Space' },
}

const keyToken = (key: string): KeyToken => KEY_DISPLAY[key.toLowerCase()] ?? { label: key }

/**
 * Ordered display tokens for a shortcut, formatted for the platform: modifiers
 * first (ctrl, alt, shift) then the key. macOS renders the modifiers as their
 * glyph icons (⌘ ⌥ ⇧); other platforms spell them out. The key is always written
 * as its real `KeyboardEvent.key` name — `'ArrowLeft'`, `'Enter'`, `'Escape'` —
 * and mapped to its glyph or friendlier label here, so the cap you show and the
 * combo you bind are the same token. Casing of any text is left to the renderer
 * (the `Kbd` cap uppercases it). Exported for testing.
 */
export const shortcutTokens = (shortcut: ShortcutDefinition, mac: boolean): KeyToken[] => {
  const tokens: KeyToken[] = []
  if (shortcut.ctrl) tokens.push(mac ? { label: 'Command', icon: Command } : { label: 'Ctrl' })
  if (shortcut.alt) tokens.push(mac ? { label: 'Option', icon: Option } : { label: 'Alt' })
  if (shortcut.shift) tokens.push(mac ? { label: 'Shift', icon: ArrowBigUp } : { label: 'Shift' })
  tokens.push(keyToken(shortcut.key))
  return tokens
}
