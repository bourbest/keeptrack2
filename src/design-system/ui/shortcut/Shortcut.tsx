import { styled } from '@mui/material/styles'
import Icon from '../components/Icon'
import { shortcutTokens } from './format'
import Kbd from './Kbd'
import { isMac } from './platform'
import { useHasKeyboard } from './useHasKeyboard'
import { useShortcut, type ShortcutDefinition } from './useShortcut'

interface ShortcutBaseProps {
  /** The shortcut to display. */
  shortcut: ShortcutDefinition
  /**
   * Force the caps to a platform for display (`true` → `⌘ ⌥ ⇧`, `false` →
   * `Ctrl`/`Alt`/`Shift`); defaults to auto-detection.
   */
  mac?: boolean
  /**
   * Render the caps even on touch-only devices, where they otherwise auto-hide
   * (no hardware keyboard). Use for legends/docs that should always show.
   */
  forceDisplay?: boolean
}

/** An active shortcut: binds the listener and fires `onTrigger` while mounted. */
export interface ActiveShortcutProps extends ShortcutBaseProps {
  displayOnly?: false
  /** Called when the shortcut is pressed. */
  onTrigger: (event: KeyboardEvent) => void
}

/** A display-only shortcut: renders the caps as a legend and binds nothing. */
export interface DisplayOnlyShortcutProps extends ShortcutBaseProps {
  /** Render the caps as a legend only — no listener is bound, no `onTrigger`. */
  displayOnly: true
  onTrigger?: never
}

export type ShortcutProps = ActiveShortcutProps | DisplayOnlyShortcutProps

const Root = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing(0.5),
}))

// The visible caps, shared by both modes. Auto-hides on touch-only devices (no
// hardware keyboard), where a shortcut hint is meaningless — unless forced.
const Caps = ({
  shortcut,
  mac,
  forceDisplay,
}: {
  shortcut: ShortcutDefinition
  mac: boolean
  forceDisplay: boolean
}) => {
  const hasKeyboard = useHasKeyboard()
  if (!forceDisplay && !hasKeyboard) return null
  return (
    <Root>
      {shortcutTokens(shortcut, mac).map(({ label, icon }) => (
        <Kbd key={label}>
          {icon ? <Icon icon={icon} size="inherit" role="img" aria-label={label} /> : label}
        </Kbd>
      ))}
    </Root>
  )
}

// Active mode is its own component so the display-only path never calls
// `useShortcut` (no listener bound, no registry entry).
const ActiveShortcut = ({
  shortcut,
  onTrigger,
  mac,
  forceDisplay,
}: {
  shortcut: ShortcutDefinition
  onTrigger: (event: KeyboardEvent) => void
  mac: boolean
  forceDisplay: boolean
}) => {
  useShortcut(shortcut, onTrigger)
  return <Caps shortcut={shortcut} mac={mac} forceDisplay={forceDisplay} />
}

/**
 * Renders a keyboard shortcut as one key cap per key, formatted for the current
 * OS (`⌘ ⌥ ⇧` on macOS, `Ctrl`/`Alt`/`Shift` elsewhere; keys uppercase), e.g.
 * `[CTRL] [K]`. The caps auto-hide on touch-only devices.
 *
 * By default it also **binds** the shortcut and fires `onTrigger` (active only
 * while mounted). Pass `displayOnly` to render it purely as a legend — no
 * listener is bound and no `onTrigger` is needed. For a listener with no visible
 * cap, use `useShortcut` directly.
 */
const Shortcut = (props: ShortcutProps) => {
  const mac = props.mac ?? isMac
  const forceDisplay = props.forceDisplay ?? false
  return props.displayOnly ? (
    <Caps shortcut={props.shortcut} mac={mac} forceDisplay={forceDisplay} />
  ) : (
    <ActiveShortcut
      shortcut={props.shortcut}
      onTrigger={props.onTrigger}
      mac={mac}
      forceDisplay={forceDisplay}
    />
  )
}

export default Shortcut
