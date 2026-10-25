import { shortcutTokens } from './format'
import { isMac } from './platform'
import { eventSignature, shortcutSignature } from './signature'
import type { ShortcutDefinition } from './useShortcut'

/** A live shortcut binding tracked by the registry. */
export interface Registration {
  shortcut: ShortcutDefinition
  handler: (event: KeyboardEvent) => void
  preventDefault: boolean
}

// signature → registrations in arrival order. The first entry owns the combo and
// is the only one dispatched to; the rest are duplicates kept in line so one of
// them takes over if the owner unregisters. A single window listener serves all.
const registrations = new Map<string, Registration[]>()
let bound = false

const describe = (shortcut: ShortcutDefinition): string =>
  shortcutTokens(shortcut, isMac)
    .map((token) => token.label)
    .join('+')

// A binding with no primary modifier and no Alt — `D`, `/`, `Shift`+`K`. Shift
// alone does not exempt it: `Shift`+`K` *is* typing (it produces a capital K),
// whereas `Ctrl`+`D` can never be part of a word.
const isBareKey = (shortcut: ShortcutDefinition): boolean => !shortcut.ctrl && !shortcut.alt

/**
 * Whether a keystroke landed somewhere it is text, not a command — an input,
 * textarea, select or contenteditable. The registry suppresses bare-key
 * shortcuts on these; a screen that owns its own keydown handler should apply
 * the same rule, so typing "no match" into a reason field can't fire `N`.
 *
 * Contenteditable is matched by attribute rather than through
 * `isContentEditable`: the property is false on a descendant the event actually
 * landed on, and jsdom doesn't implement it at all.
 */
export const isFieldTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.closest('[contenteditable=""], [contenteditable="true"]') !== null
}

// Whether any *owning* registration is a bare key — i.e. whether this page has
// set the trap that `releaseFocusedField` is the hatch out of.
const hasBareKeyBinding = (): boolean => {
  for (const queue of registrations.values()) {
    const owner = queue[0]
    if (owner && isBareKey(owner.shortcut)) return true
  }
  return false
}

/**
 * Escape blurs a focused field, so the single-key shortcuts suppressed while
 * typing become reachable again — `Tab` only walks to the next control, it never
 * leaves the field context.
 *
 * Deliberately narrow, so it can't steal an Escape that already means something:
 * only while a bare-key binding is live (a page that sets no trap needs no
 * hatch), only from a field, never once a descendant has handled the event
 * (MUI's Autocomplete / Select / pickers close their popups that way), and never
 * inside a dialog — a dialog owns Escape for dismissal, and a two-stage escape
 * would change how every dialog in the fleet behaves.
 */
const releaseFocusedField = (event: KeyboardEvent): void => {
  if (event.defaultPrevented || !hasBareKeyBinding()) return
  const target = event.target
  if (!isFieldTarget(target)) return
  const field = target as HTMLElement
  if (field.closest('[role="dialog"]')) return
  // Focus lands on the document body. A page that owns a roving list should hand
  // it somewhere better — `useListNavigation`'s `focusActive()` is that landing
  // spot — which the registry can't do for it without knowing the page's layout.
  field.blur()
}

const handleKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') releaseFocusedField(event)

  const owner = registrations.get(eventSignature(event, isMac))?.[0]
  if (!owner) return
  // A bare-key binding must not fire while the user is typing — with `D` bound to
  // discard, a reference number containing a `d` would trigger it. A modifier
  // binding still fires from inside a field, since it can't be typing.
  if (isBareKey(owner.shortcut) && isFieldTarget(event.target)) return
  if (owner.preventDefault) event.preventDefault()
  owner.handler(event)
}

/**
 * Registers a shortcut against the shared keydown dispatcher and returns an
 * unregister function. Only the first registration of a given combo is active;
 * any later one is queued, logs a console warning, and only starts firing if the
 * active one unregisters first. Collapses all bindings onto one window listener.
 */
export const registerShortcut = (registration: Registration): (() => void) => {
  const signature = shortcutSignature(registration.shortcut)
  const queue = registrations.get(signature) ?? []
  queue.push(registration)
  registrations.set(signature, queue)

  if (queue.length > 1) {
    console.warn(
      `[Shortcut] "${describe(registration.shortcut)}" is already bound — this listener will not fire until the existing one unmounts.`,
    )
  }

  if (!bound) {
    window.addEventListener('keydown', handleKeyDown)
    bound = true
  }

  return () => {
    const queue = registrations.get(signature)
    if (queue) {
      const index = queue.indexOf(registration)
      if (index !== -1) queue.splice(index, 1)
      if (queue.length === 0) registrations.delete(signature)
    }
    if (registrations.size === 0 && bound) {
      window.removeEventListener('keydown', handleKeyDown)
      bound = false
    }
  }
}
