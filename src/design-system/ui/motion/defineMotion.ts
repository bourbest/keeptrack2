import type { CSSObject, keyframes, Theme } from '@mui/material'

/** Plays once on mount. */
export interface EntranceDefinition {
  kind: 'entrance'
  keyframes: ReturnType<typeof keyframes>
  /** In ms. */
  duration: number
  easing: string
}

/** Eases into a `:hover` state and back. */
export interface HoverDefinition {
  kind: 'hover'
  /** In ms. */
  duration: number
  /** The hovered state; each property it sets is transitioned. */
  hover: (theme: Theme) => CSSObject
  /** What the hovered state drops under `prefers-reduced-motion`, which also cuts the transition. */
  reduced: CSSObject
}

export type MotionDefinition = EntranceDefinition | HoverDefinition

/** Types a motion for the registry, keeping its `kind` literal. */
export const defineMotion = <D extends MotionDefinition>(definition: D): D => definition
