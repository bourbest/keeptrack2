import { Box, Divider, Stack, styled } from '@mui/material'
import { Ban, Check, Circle, CircleAlert, CircleDot, type LucideIcon } from 'lucide-react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import ArrowPopover from '../components/ArrowPopover'
import { useHoverPopover } from '../menu'
import { schemePalette } from '../theme/vars'
import { Caption, FieldLabel, StrongValue } from '../typography'
import { getEnumFlow } from './registry'
import { deriveStepStates, type EnumStepperState, type StepState } from './stepperState'
import type { EnumObject } from './types'
import { useEnumLabel } from './useEnumLabel'

export interface EnumStepperProps<E extends EnumObject> {
  /** The registered enum set (drives per-step labels via its descriptors). */
  set: E
  /** The current step — constrained to the set, so an out-of-set value won't compile. */
  value: E[keyof E]
  /**
   * The flow to place `value` on, overriding the one registered for `set` — pass it when the
   * flow varies per subject (a financing program that skips a stage), so the rail shows the
   * stages that subject actually has instead of every stage the enum knows. Narrows the
   * registered order; keep its sequence. Omit for the registered flow.
   */
  steps?: readonly E[keyof E][]
  /**
   * The one modifier for the whole flow. `active` (default) progresses normally;
   * `blocked` marks the current step as needing attention; `rejected` stalls it —
   * the current step and everything after read as rejected. Every node's state is
   * derived from this + the value's position; you never set nodes individually.
   */
  state?: EnumStepperState
}

// The lucide glyph each state reads — leading headline icon + each popover row.
const STATE_ICON: Record<StepState, LucideIcon> = {
  completed: Check,
  current: CircleDot,
  blocked: CircleAlert,
  rejected: Ban,
  pending: Circle,
}

// Icon/label color per state (MUI palette token). Completed reads success-green
// here even mid-flow; the rail nodes carry the blue→green "journey" treatment.
const STATE_TEXT: Record<StepState, string> = {
  completed: 'success.main',
  current: 'warning.main',
  blocked: 'warning.main',
  rejected: 'text.disabled',
  pending: 'text.disabled',
}

// Which global i18n key each state's label reads. `as const` keeps the values
// literal so `t()` accepts them as known keys (no defaultValue needed).
const STATE_LABEL = {
  completed: 'enumStepper.completed',
  current: 'enumStepper.current',
  blocked: 'enumStepper.blocked',
  rejected: 'enumStepper.rejected',
  pending: 'enumStepper.pending',
} as const satisfies Record<StepState, string>

// A node on the rail. Completed reads primary (the blue journey) until the whole
// flow is done, then success-green; current/blocked are amber with a soft halo
// (blocked's is stronger); rejected/pending are hollow. Colors via schemePalette
// so they follow light/dark.
const Node = styled('span', {
  shouldForwardProp: (prop) => prop !== 'nodeState' && prop !== 'complete',
})<{ nodeState: StepState; complete: boolean }>(({ theme, nodeState, complete }) => {
  const palette = schemePalette(theme)
  const size = 8
  const base = {
    display: 'inline-block',
    flexShrink: 0,
    width: size,
    height: size,
    borderRadius: '50%',
    transition: theme.transitions.create(['background-color', 'box-shadow']),
  }
  switch (nodeState) {
    case 'completed':
      return { ...base, backgroundColor: complete ? palette.success.main : palette.primary.main }
    case 'current':
      return { ...base, backgroundColor: palette.warning.main, boxShadow: `0 0 0 3px ${palette.warning.background}` }
    case 'blocked':
      return {
        ...base,
        backgroundColor: palette.warning.main,
        boxShadow: `0 0 0 3px ${palette.warning.backgroundHover}`,
      }
    case 'rejected':
    case 'pending':
      return { ...base, backgroundColor: 'transparent', border: `1px solid ${palette.divider}` }
  }
})

// The rail segment leading into a node: solid-ish where travelled (primary, or
// green once complete), faint grey ahead.
const Rail = styled('span', {
  shouldForwardProp: (prop) => prop !== 'railState' && prop !== 'complete',
})<{ railState: StepState; complete: boolean }>(({ theme, railState, complete }) => {
  const palette = schemePalette(theme)
  const base = {
    flexShrink: 0,
    height: 2,
    width: 12,
    borderRadius: 1,
    transition: theme.transitions.create('background-color'),
  }
  switch (railState) {
    case 'completed':
      return { ...base, backgroundColor: complete ? palette.success.main : palette.primary.main, opacity: complete ? 0.7 : 0.6 }
    case 'current':
    case 'blocked':
      return { ...base, backgroundColor: palette.primary.main, opacity: 0.5 }
    default:
      return { ...base, backgroundColor: palette.divider }
  }
})

// A colored lucide glyph sized to the surrounding text (inherits currentColor).
const StateIcon = ({ state, size }: { state: StepState; size: number }) => {
  const Glyph = STATE_ICON[state]
  return (
    <Box component="span" sx={{ display: 'inline-flex', color: STATE_TEXT[state] }}>
      <Glyph size={size} aria-hidden />
    </Box>
  )
}

/**
 * Status **dot-stepper** — the discrete-flow counterpart to `EnumChip`. Places
 * the current `value` on the flow registered for `set` (see `registerEnumSet`'s `order`)
 * and renders a leading state icon + label + a connected rail of nodes, with a
 * hover/focus "resume" popover breaking the flow down step by step. Labels come
 * from the same enum descriptors as `EnumChip`; the node colors are progress
 * state (blue journey → green complete; amber = current/attention; grey =
 * rejected/upcoming). Falls back to a plain label if no flow is registered.
 */
export const EnumStepper = <E extends EnumObject>({
  set,
  value,
  steps,
  state = 'active',
}: EnumStepperProps<E>) => {
  // The stepper's own strings live in `global` and pass `{ ns: 'global' }` explicitly;
  // step labels come from the set's descriptors, like EnumChip's.
  const { t } = useTranslation()
  const enumLabel = useEnumLabel()
  // Hover/focus resume — drives ArrowPopover with the same tuple useMenu returns.
  const [triggerProps, popoverProps] = useHoverPopover()
  // A per-subject flow wins over the registered one; an empty override reads as "no flow".
  const order = (steps as readonly string[] | undefined) ?? getEnumFlow(set)
  const currentLabel = enumLabel(set, value as string)

  // No flow registered → nothing to step through; degrade to the plain label.
  if (!order || order.length === 0) return <FieldLabel>{currentLabel}</FieldLabel>

  const total = order.length
  const activeIndex = order.indexOf(value as string)
  const isComplete = state === 'active' && activeIndex === total - 1
  const states = deriveStepStates(order, value as string, state)

  // Count of stages reached — before the stall when rejected, the whole flow
  // when complete, else through the current step.
  const completedCount =
    state === 'rejected' ? Math.max(activeIndex, 0) : isComplete ? total : activeIndex >= 0 ? activeIndex + 1 : 0

  const headlineState: StepState =
    state === 'rejected'
      ? 'rejected'
      : state === 'blocked'
        ? 'blocked'
        : isComplete
          ? 'completed'
          : activeIndex < 0
            ? 'pending'
            : 'current'
  const headerLabel = state === 'rejected' ? t('enumStepper.rejected', { ns: 'global' }) : currentLabel
  const labelColor = state === 'rejected' ? 'text.secondary' : state === 'blocked' ? 'warning.dark' : 'text.primary'
  const progressText = t('enumStepper.progress', { ns: 'global', current: completedCount, total })

  // The resume shown inside the ArrowPopover — the per-step breakdown. Content only;
  // ArrowPopover (driven by useHoverPopover's popoverProps) is the popover itself.
  const resume = (
    <Stack sx={{ width: 256, p: 1.5 }} spacing={1}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
        <StrongValue>{t('enumStepper.title', { ns: 'global' })}</StrongValue>
        <Caption sx={{ fontVariantNumeric: 'tabular-nums' }}>{progressText}</Caption>
      </Stack>
      <Divider />
      <Stack component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }} spacing={0.75}>
        {order.map((step, i) => {
          const s = states[i]
          const stepLabel = enumLabel(set, step)
          const muted = s === 'pending' || s === 'rejected'
          return (
            <Stack key={step} component="li" direction="row" alignItems="center" spacing={1}>
              <StateIcon state={s} size={13} />
              <Caption sx={{ color: muted ? 'text.secondary' : 'text.primary', flex: 1 }}>{stepLabel}</Caption>
              <Caption sx={{ color: STATE_TEXT[s] }}>{t(STATE_LABEL[s], { ns: 'global' })}</Caption>
            </Stack>
          )
        })}
      </Stack>
    </Stack>
  )

  return (
    <>
      <Stack
        {...triggerProps}
        spacing={0.75}
        tabIndex={0}
        aria-label={`${headerLabel} — ${progressText}`}
        sx={{ cursor: 'default', width: 'fit-content', minWidth: 128 }}
      >
        {/* Headline: state icon + label + reached/total count. */}
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <StateIcon state={headlineState} size={14} />
          <FieldLabel sx={{ color: labelColor }}>{headerLabel}</FieldLabel>
          <Caption sx={{ ml: 'auto', pl: 1, fontVariantNumeric: 'tabular-nums' }}>
            {completedCount}/{total}
          </Caption>
        </Stack>

        {/* The connected rail — nodes joined by a single continuous line. */}
        <Box
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={state === 'blocked' || state === 'rejected' ? Math.max(activeIndex, 0) : completedCount}
          aria-valuetext={progressText}
          sx={{ display: 'inline-flex', alignItems: 'center' }}
        >
          {states.map((s, i) => (
            <Fragment key={i}>
              {i > 0 && <Rail railState={s} complete={isComplete} />}
              <Node nodeState={s} complete={isComplete} />
            </Fragment>
          ))}
        </Box>
      </Stack>
      <ArrowPopover {...popoverProps} side="top">
        {resume}
      </ArrowPopover>
    </>
  )
}
