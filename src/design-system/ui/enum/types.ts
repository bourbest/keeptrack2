import type { DefaultNamespace, FlatNamespace } from '@ds/core/i18n'
import type { LucideIcon } from 'lucide-react'
import type { TranslationKey } from '../error/TranslatedError'
import type { StatusColor } from '../theme/vars'

/**
 * The color an enum value renders in — an alias of the shared {@link StatusColor}.
 * Each one carries the soft `.background`/`.border`/`.dark` tokens the chip and the
 * `EnumBanner` callout read.
 */
export type EnumColor = StatusColor

/**
 * One enum value's presentation, declared once in a set: a themed color, an
 * optional lucide icon, and a typed i18n label key (resolved at render in the
 * set's namespace — see `registerEnumSet`'s `ns`). `Ns` defaults to the default
 * namespace; pass the set's namespace (e.g. `'enum'`) to type `labelKey` against
 * that namespace's keys. In the library `labelKey` falls back to `string`; in apps
 * that augment `CustomTypeOptions` it's the real key union, so a bad key fails to compile.
 */
export interface EnumDescriptor<Ns extends FlatNamespace = DefaultNamespace> {
  color: EnumColor
  icon?: LucideIcon
  labelKey: TranslationKey<Ns>
}

/**
 * A descriptor in a *graded* set (see `registerEnumSet`'s `grades`), where `color` is
 * optional: a value on the gradient takes its color from its position, and a value left
 * off the gradient still declares its own. Declaring both is a registration error — the
 * position would win and the color would never paint.
 */
export type GradedEnumDescriptor<Ns extends FlatNamespace = DefaultNamespace> = Omit<
  EnumDescriptor<Ns>,
  'color'
> & {
  color?: EnumColor
}

/** A "set" is a string enum object — value-keyed at runtime, identity-keyed in the registry. */
export type EnumObject = Record<string, string>
