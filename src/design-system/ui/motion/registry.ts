import type { CSSObject, Theme } from '@mui/material'
import type { EntranceDefinition, HoverDefinition, MotionDefinition } from './defineMotion'
import { appear } from './motions/appear'
import { lift } from './motions/lift'
import { slide } from './motions/slide'

// The one list of motions. One added here is resolved by `motionStyles`, listed by its
// kind's names, and — an entrance — becomes a valid `motion` prop everywhere.
const motions = { appear, lift, slide } as const

type Motions = typeof motions
type NamesOf<K extends MotionDefinition['kind']> = {
  [N in keyof Motions]: Motions[N]['kind'] extends K ? N : never
}[keyof Motions]

/** Every registered motion. */
export type MotionName = keyof Motions
/** An entrance, played on mount — the value a `motion` prop takes. */
export type EntranceMotion = NamesOf<'entrance'>
/** A hover motion, for a surface that reads as pressable. */
export type HoverMotion = NamesOf<'hover'>

const namesOf = (kind: MotionDefinition['kind']) =>
  (Object.keys(motions) as MotionName[]).filter((name) => motions[name].kind === kind)

/** The registered entrances, in registry order. */
export const entranceMotions = namesOf('entrance') as EntranceMotion[]
/** The registered hover motions, in registry order. */
export const hoverMotions = namesOf('hover') as HoverMotion[]

export interface MotionOptions {
  /** Ms before it plays. Default `0`. */
  delay?: number
}

const REDUCED = '@media (prefers-reduced-motion: reduce)'

const kebab = (property: string) => property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

const entranceStyles = ({ keyframes, duration, easing }: EntranceDefinition, delay: number): CSSObject => ({
  // `both` holds the start state through the delay, so a staggered item doesn't flash in first.
  animation: `${keyframes} ${duration}ms ${easing} ${delay}ms both`,
  [REDUCED]: { animation: 'none' },
})

const hoverStyles = ({ duration, hover, reduced }: HoverDefinition, theme: Theme): CSSObject => {
  const hovered = hover(theme)
  return {
    transition: theme.transitions.create(Object.keys(hovered).map(kebab), {
      duration,
      easing: theme.transitions.easing.easeOut,
    }),
    '&:hover': hovered,
    [REDUCED]: { transition: 'none', '&:hover': reduced },
  }
}

/**
 * A registered motion as a theme callback, for `styled`, `sx`, or a theme override.
 * Every motion honors `prefers-reduced-motion` here, so none can forget to.
 */
export function motionStyles(name: EntranceMotion, options?: MotionOptions): (theme: Theme) => CSSObject
export function motionStyles(name: HoverMotion): (theme: Theme) => CSSObject
export function motionStyles(name: MotionName, { delay = 0 }: MotionOptions = {}): (theme: Theme) => CSSObject {
  const motion: MotionDefinition = motions[name]
  return (theme) => (motion.kind === 'entrance' ? entranceStyles(motion, delay) : hoverStyles(motion, theme))
}
