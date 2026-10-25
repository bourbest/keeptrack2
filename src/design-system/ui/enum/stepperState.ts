/** The one modifier the consumer sets for the whole flow. */
export type EnumStepperState = 'active' | 'blocked' | 'rejected'

/** The derived state of a single step (node). */
export type StepState = 'completed' | 'current' | 'blocked' | 'rejected' | 'pending'

/**
 * Derive every step's state from the ordered flow, the current value, and the
 * one overall `state` modifier — a pure function, so the rail and the popover
 * can never disagree. `completed`/`pending` come from position relative to the
 * current step; `current` becomes `blocked`/`rejected` per the modifier;
 * reaching the last step while `active` completes the whole flow. A value not in
 * the flow yields all `pending`, or all `rejected` when the modifier says the
 * subject stalled — a flow narrowed past the stalling step still reads as stalled.
 */
export const deriveStepStates = (
  order: readonly string[],
  value: string,
  state: EnumStepperState,
): StepState[] => {
  const currentIndex = order.indexOf(value)
  const last = order.length - 1
  return order.map((_, i) => {
    if (currentIndex < 0) return state === 'rejected' ? 'rejected' : 'pending'
    if (state === 'rejected') return i < currentIndex ? 'completed' : 'rejected'
    if (state === 'active' && currentIndex === last) return 'completed'
    if (i < currentIndex) return 'completed'
    if (i === currentIndex) return state === 'blocked' ? 'blocked' : 'current'
    return 'pending'
  })
}
