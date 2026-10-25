import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Banner, { type BannerProps } from '../components/Banner'
import type { StatusColor } from '../theme/vars'
import { getEnumDescriptor } from './registry'
import type { EnumObject } from './types'

export interface EnumBannerProps<E extends EnumObject> extends Omit<BannerProps, 'severity' | 'title' | 'icon'> {
  /** The registered enum set. */
  set: E
  /** An enum member — constrained to the set. */
  value: E[keyof E]
  /** The bespoke message for this occurrence (the set supplies color/icon/title). */
  children?: ReactNode
}

/**
 * A fuller status callout — looks up the set entry for `value` (color, icon,
 * localized title) and renders a {@link Banner} with it, plus a per-instance
 * `children` description. Shares the registry with `EnumChip` + the grid column,
 * so color/icon/title stay in lockstep. `Banner` carries the full status color
 * range (`primary`/`secondary`/`purple`/`blue`/`teal` on top of the four
 * severities), so any registered enum color renders correctly.
 */
export const EnumBanner = <E extends EnumObject>({ set, value, children, ...props }: EnumBannerProps<E>) => {
  const { t } = useTranslation()
  const descriptor = getEnumDescriptor(set, value)
  if (!descriptor) return null
  const { color, icon, labelKey, ns } = descriptor
  return (
    // A graded set resolves to a rating anchor, which `severity` doesn't accept — ramp
    // colors are kept out of `StatusColor` so nothing hand-writes one. It paints through
    // the same soft Alert recipe (see the MuiAlert variants), and the registry is the only
    // thing that can produce one, so the cast is confined here.
    <Banner severity={color as StatusColor} icon={icon ?? false} title={t(labelKey, { ns })} {...props}>
      {children}
    </Banner>
  )
}
