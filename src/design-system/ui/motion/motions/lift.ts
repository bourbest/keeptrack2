import { defineMotion } from '../defineMotion'

/** A 4px lift, a deeper shadow and an accent border — a surface that reads as pressable. */
export const lift = defineMotion({
  kind: 'hover',
  duration: 200,
  hover: (theme) => ({
    transform: 'translateY(-4px)',
    boxShadow: theme.shadows[6],
    borderColor: theme.vars.palette.secondary.main,
  }),
  // The shadow and border cue still switch, instantly; the lift is dropped.
  reduced: { transform: 'none' },
})
