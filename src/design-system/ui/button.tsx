import { Button, type ButtonProps, type IconButtonProps } from '@mui/material'
import { styled } from '@mui/material/styles'
import type { LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import Icon from './components/Icon'
import { ICON_SIZE_FOR_CONTROL } from './theme/controlSizes'

/**
 * The Intent System for action surfaces — a dev declares **what an action
 * represents**, never **how it looks**. Two independent axes compose into the
 * look; there is no `variant`/`color` knob to get wrong, and no off-brand
 * combination is expressible.
 *
 * - **{@link Tone}** — *what the action represents.* Semantic and **cross-surface**:
 *   the same tone is meaningful on a button, a dialog confirm, and a form submit,
 *   and renders identically on each (they all read the same mapper).
 * - **{@link Emphasis}** — *how prominent the button is on its surface.* The
 *   button surface's "mode". Still a meaning ("this is the principal action"),
 *   never a look.
 *
 * The look itself lives in exactly one place — the hand-authored {@link BUTTON_LOOK}
 * grid — so a destructive button, a destructive dialog confirm, and a `delete`
 * form submit are byte-identical. Raw `<Button>` stays eslint-banned; reach for
 * `<ActionButton>` and pick a tone/emphasis.
 */

// --- Tone — the cross-surface dictionary ------------------------------------

/**
 * What an action represents. A **closed** union reached for by meaning; shared
 * by every surface (button, dialog, form). Extending it is a one-entry edit here
 * plus one row per mapper below — the compiler then flags any mapper missing the
 * row, so a tone can't be half-added.
 */
export type Tone =
  | 'default' // no special semantic — the ordinary action (most buttons)
  | 'destructive' // irreversible / data loss (Delete, Remove)
  | 'warning' // caution, proceed-with-care
  | 'success' // confirm / approve / complete

// --- Emphasis — the button surface's mode -----------------------------------

/**
 * A button's prominence on its surface. `principal` is *the* action of the
 * surface (filled); `normal` is an ordinary action (outlined). Still a meaning,
 * not a look — the dev says "this is the principal action," never "make it
 * filled."
 */
export type Emphasis = 'principal' | 'normal'

// --- The mappers — tone → look (the one source of truth) --------------------

/** The MUI primitives a tone+emphasis resolves to. */
interface ButtonLook {
  variant: NonNullable<ButtonProps['variant']>
  color: NonNullable<ButtonProps['color']>
}

/**
 * `tone × emphasis → look`. The ONLY place button look lives. Hand-authored, not
 * computed from `tone + fill`: the `default` tone deliberately **changes hue**
 * across emphasis (cyan `primary` filled → navy `secondary` outlined), while the
 * semantic tones keep their hue and only drop the fill. A naive
 * `color === tone, variant = emphasis ? contained : outlined` formula would
 * produce an off-brand outlined-cyan normal button, so a table — not a formula —
 * is the right tool.
 */
export const BUTTON_LOOK: Record<Tone, Record<Emphasis, ButtonLook>> = {
  default: {
    principal: { variant: 'contained', color: 'primary' },
    normal: { variant: 'outlined', color: 'secondary' },
  },
  destructive: {
    principal: { variant: 'contained', color: 'error' },
    normal: { variant: 'outlined', color: 'error' },
  },
  warning: {
    principal: { variant: 'contained', color: 'warning' },
    normal: { variant: 'outlined', color: 'warning' },
  },
  success: {
    principal: { variant: 'contained', color: 'success' },
    normal: { variant: 'outlined', color: 'success' },
  },
}

/**
 * `tone → color`, for controls that take only a color (icon buttons, datagrid
 * row actions). Reads tone alone — emphasis doesn't apply to an icon button.
 */
export const TONE_COLOR = {
  default: 'primary',
  destructive: 'error',
  warning: 'warning',
  success: 'success',
} as const satisfies Record<Tone, NonNullable<IconButtonProps['color']>>

// styled(Button) base shared by every action button: the design-system raised
// shadow on the filled (contained) look + a consistent resting radius. Behavior
// defaults (loadingPosition, disableFocusRipple, LinkComponent) come from the
// MuiButton theme.
const RoleButton = styled(Button)(({ theme }) => ({
  '&.MuiButton-contained': { boxShadow: theme.shadows[1] },
})) as ComponentType<ButtonProps>

/**
 * Props of an action button: everything a `Button` takes EXCEPT `variant`/
 * `color` (which the tone+emphasis own), plus the two semantic axes. `startIcon`/
 * `endIcon` are narrowed from `ReactNode` to a lucide icon **component** — the
 * button renders and sizes it, so call sites never hand-size an `<Icon>`.
 */
export interface ActionButtonProps extends Omit<ButtonProps, 'variant' | 'color' | 'startIcon' | 'endIcon'> {
  /** What the action represents. Default: `'default'`. */
  tone?: Tone
  /** How prominent the button is on its surface. Default: `'normal'`. */
  emphasis?: Emphasis
  /** Lucide icon before the label — pass the component (`Plus`), not an element. The button sizes it. */
  startIcon?: LucideIcon
  /** Lucide icon after the label — pass the component (`ArrowRight`), not an element. The button sizes it. */
  endIcon?: LucideIcon
}

/**
 * The one button. A dev declares a **tone** and an **emphasis** (both meanings);
 * {@link BUTTON_LOOK} resolves them to the variant+color — there is no way to
 * assemble an off-brand combination. Every other `Button` prop (`onClick`,
 * `loading`, `disabled`, `fullWidth`, `size`, `sx`, `href`, …) works as usual;
 * `startIcon`/`endIcon` take a lucide icon component the button sizes itself.
 */
export const ActionButton = ({
  tone = 'default',
  emphasis = 'normal',
  startIcon,
  endIcon,
  size,
  ...props
}: ActionButtonProps) => {
  const { variant, color } = BUTTON_LOOK[tone][emphasis]
  const iconSize = ICON_SIZE_FOR_CONTROL[size ?? 'medium']
  return (
    <RoleButton
      variant={variant}
      color={color}
      size={size}
      startIcon={startIcon && <Icon icon={startIcon} size={iconSize} />}
      endIcon={endIcon && <Icon icon={endIcon} size={iconSize} />}
      {...props}
    />
  )
}
ActionButton.displayName = 'ActionButton'
