import type { DefaultNamespace, FlatNamespace } from '@ds/core/i18n'
import { MAX_GRADES, MIN_GRADES, gradeRamp } from '../theme/grade'
import type { RatingColor, SoftColor } from '../theme/vars'
import type { EnumDescriptor, EnumObject, GradedEnumDescriptor } from './types'

interface RegisteredSet {
  descriptors: Record<string, GradedEnumDescriptor>
  /** Namespace the descriptors' `labelKey`s resolve in (default namespace if absent). */
  ns?: FlatNamespace
  /** The ordered sequence the values progress through — present only for enums that are a flow. */
  order?: readonly string[]
  /**
   * Ramp color per graded value, resolved once at registration. Absent when the set isn't
   * graded, or when its `grades` didn't validate.
   */
  gradeColors?: Record<string, RatingColor>
}

// Process-global registry, keyed by the enum OBJECT's identity (not a string name),
// so a global set (declared in @ds/ui) and a local set (declared in an app) can
// never collide — there's no namespace to clash in.
const registry = new Map<EnumObject, RegisteredSet>()

/**
 * A descriptor with its presentation resolved: the namespace its `labelKey` reads in, and
 * the color it actually paints — the declared one, or the ramp anchor its position in a
 * graded set resolved to. `color` is absent only for a value a misregistered graded set
 * left without either (logged at registration); the surfaces degrade to a neutral chip.
 */
export interface ResolvedEnumDescriptor extends Omit<EnumDescriptor, 'color'> {
  color?: SoftColor
  ns?: FlatNamespace
}

export interface EnumSetOptions<E extends EnumObject, Ns extends FlatNamespace = DefaultNamespace> {
  /** Resolve every `labelKey` in this i18n namespace — e.g. `'enum'`. Omit for the default namespace. */
  ns?: Ns
  /**
   * The values in the sequence they progress through — pass it when the enum is a *flow*,
   * so `EnumStepper` (or a DataGrid `enumStepper` column) can place a "current" value in
   * the progression. Omit it for a plain status set that has no meaningful order.
   */
  order?: readonly E[keyof E][]
}

export interface GradedEnumSetOptions<E extends EnumObject, Ns extends FlatNamespace = DefaultNamespace>
  extends EnumSetOptions<E, Ns> {
  /**
   * The values that sit on the design system's gradient, **best first** — 2 to 6 of them.
   * Their color comes from their position, so the descriptors omit `color` and every
   * surface (chip, banner, grid cell, page title chip) paints the same ramp.
   *
   * Order is the only thing that says which end is good, so a set whose natural order
   * runs worst→best lists them reversed here. The ramp is relative to the *set*: the
   * first value is the greenest whether or not it's good in absolute terms — grade a set
   * that genuinely spans best→worst, and hand-pick semantic colors for one that doesn't.
   *
   * A value left out of `grades` keeps its own `color`, which is how an off-ramp value
   * (`Cancelled`, `Unknown`) stays semantic beside the gradient.
   */
  grades: readonly E[keyof E][]
}

/**
 * Resolve `grades` to a ramp color per value, reporting what types can't check: the
 * count, membership, duplicates, and a graded value that also declares a color.
 */
const resolveGrades = (
  descriptors: Record<string, GradedEnumDescriptor>,
  grades: readonly string[],
): Record<string, RatingColor> | undefined => {
  const ramp = gradeRamp(grades.length)
  if (!ramp) {
    console.error(
      `[status] a graded enum set takes ${MIN_GRADES}–${MAX_GRADES} grades, got ${grades.length} — grading is off for this set.`,
    )
    return undefined
  }
  const resolved: Record<string, RatingColor> = {}
  grades.forEach((value, i) => {
    if (!(value in descriptors)) {
      console.error(`[status] enum grade references "${value}", which is not in the set.`)
      return
    }
    if (value in resolved) {
      console.error(`[status] enum grade lists "${value}" more than once.`)
      return
    }
    if (descriptors[value].color) {
      console.error(`[status] enum value "${value}" is graded, so its own color would never paint — remove it.`)
    }
    resolved[value] = ramp[i]
  })
  return resolved
}

/**
 * Register an enum "set" — the single source mapping each enum value to its
 * `{ color, icon, labelKey }`. The descriptor map is typed `Record<E[keyof E],
 * EnumDescriptor<Ns>>`, so omitting a value (or adding a stray key) is a compile
 * error — you can't ship a half-described set. A runtime backstop catches what
 * types can't (numeric enums' reverse mappings, untyped callers). **Use string
 * enums** so the compile-time and runtime checks agree.
 *
 * Pass `ns` to resolve every `labelKey` in that i18n namespace — e.g. `'enum'`,
 * whose keys are `EnumName.value` (see `@ds/core` `enum.json`). It also types
 * `labelKey` against that namespace's keys. Omit `ns` for the default namespace.
 *
 * Pass `order` when the enum is a *flow*, so `EnumStepper` can place a "current" value in
 * the progression, and `grades` when it's a *gradient* — an ordered scale whose colors
 * should come from position rather than being picked one by one. Both are sequences and a
 * set can declare both, but they mean different things: `order` is progress, `grades` is
 * severity, and only `grades` decides a color.
 */
export function registerEnumSet<E extends EnumObject, Ns extends FlatNamespace = DefaultNamespace>(
  enumObj: E,
  descriptors: Record<E[keyof E], GradedEnumDescriptor<Ns>>,
  options: GradedEnumSetOptions<E, Ns>,
): void
export function registerEnumSet<E extends EnumObject, Ns extends FlatNamespace = DefaultNamespace>(
  enumObj: E,
  descriptors: Record<E[keyof E], EnumDescriptor<Ns>>,
  options?: EnumSetOptions<E, Ns>,
): void
/** @deprecated Pass `{ ns, order }` instead — the positional form can't carry `grades`. */
export function registerEnumSet<E extends EnumObject, Ns extends FlatNamespace = DefaultNamespace>(
  enumObj: E,
  descriptors: Record<E[keyof E], EnumDescriptor<Ns>>,
  ns?: Ns,
  order?: readonly E[keyof E][],
): void
export function registerEnumSet<E extends EnumObject, Ns extends FlatNamespace = DefaultNamespace>(
  enumObj: E,
  descriptors: Record<E[keyof E], GradedEnumDescriptor<Ns>>,
  optionsOrNs?: EnumSetOptions<E, Ns> | GradedEnumSetOptions<E, Ns> | Ns,
  order?: readonly E[keyof E][],
): void {
  if (registry.has(enumObj)) {
    console.error('[status] this enum set is already registered — ignoring the duplicate registration.')
    return
  }
  // `ns` is a string and the options bag is an object, so the deprecated positional form
  // is distinguishable from the current one without a flag.
  const options: GradedEnumSetOptions<E, Ns> | EnumSetOptions<E, Ns> =
    optionsOrNs && typeof optionsOrNs === 'object' ? optionsOrNs : { ns: optionsOrNs, order }
  const grades = 'grades' in options ? (options.grades as readonly string[]) : undefined

  const map = descriptors as Record<string, GradedEnumDescriptor>
  const gradeColors = grades ? resolveGrades(map, grades) : undefined
  registry.set(enumObj, {
    descriptors: map,
    ns: options.ns,
    order: options.order as readonly string[] | undefined,
    gradeColors,
  })

  for (const value of Object.values(enumObj)) {
    const descriptor = map[value]
    if (!descriptor) {
      console.error(`[status] enum set is missing a descriptor for value "${value}".`)
    } else if (!descriptor.color && !gradeColors?.[value]) {
      console.error(`[status] enum value "${value}" has no color and is not in \`grades\`.`)
    }
  }
  if (options.order) {
    const seen = new Set<string>()
    for (const value of options.order as readonly string[]) {
      if (!(value in map)) console.error(`[status] enum flow references "${value}", which is not in the set.`)
      if (seen.has(value)) console.error(`[status] enum flow lists "${value}" more than once.`)
      seen.add(value)
    }
  }
}

/**
 * Look up the resolved presentation for an enum value (color, icon, label key, and the
 * set's namespace), or `undefined` if the set/value isn't registered. A graded set's
 * color is its value's position on the ramp, resolved here, so every surface reading this
 * paints the gradient without knowing it exists.
 */
export const getEnumDescriptor = (enumObj: EnumObject, value: string): ResolvedEnumDescriptor | undefined => {
  const set = registry.get(enumObj)
  const descriptor = set?.descriptors[value]
  return descriptor ? { ...descriptor, color: set?.gradeColors?.[value] ?? descriptor.color, ns: set?.ns } : undefined
}

/**
 * The registered ordered values for an enum (the `order` passed to
 * `registerEnumSet`), or `undefined` if the set isn't registered or has no flow.
 */
export const getEnumFlow = (enumObj: EnumObject): readonly string[] | undefined => registry.get(enumObj)?.order
