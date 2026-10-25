import type { RatingColor } from './vars'

/** The rating anchors in ramp order, best → worst. The runtime source for the theme overrides. */
export const RATING_COLORS = ['rating1', 'rating2', 'rating3', 'rating4', 'rating5', 'rating6'] as const

/**
 * Which anchors an N-value grade paints with. Hand-picked per N rather than sampled,
 * because the six anchors are not one continuous ramp: OKLCH hue runs 167° → 188° → 236°
 * and then jumps to 46° → 37° → 27°. `color-mix` takes the shorter hue arc across that
 * ~180° seam, which resolves to magenta in light and green in dark — so evenly spaced
 * sampling is only safe at N = 2, 4 and 6.
 *
 * The picks keep cool anchors for the good end and warm ones for the bad end, and skip
 * blue `rating3`: blue reads as a statement of *kind* (info), not of severity. N = 6 is
 * the exception — with six grades every anchor is needed.
 */
const GRADE_RAMPS: Record<number, readonly RatingColor[]> = {
  2: ['rating1', 'rating6'],
  3: ['rating1', 'rating4', 'rating6'],
  4: ['rating1', 'rating2', 'rating4', 'rating6'],
  5: ['rating1', 'rating2', 'rating4', 'rating5', 'rating6'],
  6: RATING_COLORS,
}

export const MIN_GRADES = 2
export const MAX_GRADES = RATING_COLORS.length

/**
 * The ramp for a grade of `count` values, best → worst — `undefined` outside 2…6. Above
 * six, a reader can't rank the shades by eye, so there is deliberately no answer.
 */
export const gradeRamp = (count: number): readonly RatingColor[] | undefined => GRADE_RAMPS[count]
