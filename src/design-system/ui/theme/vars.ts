import type { ChipProps } from '@mui/material'
import type { Theme } from '@mui/material/styles'

/**
 * Scheme-aware palette accessor — the one guard for reading colors in styling
 * callbacks.
 *
 * The design-system theme runs with `cssVariables` on, so `theme.vars.palette.*`
 * are CSS variables that follow light/dark. But bare `theme.vars` is `undefined`
 * on legacy themes built without `cssVariables` (e.g. apps still on
 * `GLOBAL_OVERRIDES`), where reaching into `.palette` would throw. The
 * `?? theme` fallback keeps the same call working on both: CSS-var colors when
 * vars are on, the static palette when they're off.
 *
 * Use this instead of bare `theme.palette` (which the lint rule bans) and
 * instead of bare `theme.vars.palette` (which is not backward-compatible).
 *
 * @example
 * styled(Foo)(({ theme }) => ({ color: schemePalette(theme).text.secondary }))
 */
export const schemePalette = (theme: Theme) => (theme.vars ?? theme).palette

/**
 * The interactive accent — nav selection, focus rings, links, tabs, slider track.
 *
 * `palette.accent` resolves the brand-slot swap once (`secondary` in light, `primary` in
 * dark), so a styling callback reads one token instead of branching on the scheme.
 *
 * It exists only on the design-system theme, and these components also render under a
 * bare `createTheme()` and the legacy `GLOBAL_OVERRIDES` theme. A missing *sub*-property
 * (`secondary.background`) degrades to an ignored declaration, but a missing *group*
 * throws on property access — so fall back to the slot the accent occupies in light,
 * which every MUI theme has. Same reason `schemePalette` above falls back to `theme`.
 */
export const accentColor = (theme: Theme) => {
  const palette = schemePalette(theme)
  return (palette as Partial<typeof palette>).accent ?? palette.secondary
}

/**
 * The table header band. Same guard as `accentColor` — a missing palette *group* throws on
 * access, so under a bare `createTheme()` this falls back to the paper surface used before.
 */
export const tableHeadBand = (theme: Theme) => {
  const palette = schemePalette(theme)
  return (palette as Partial<typeof palette>).tableHead ?? { bg: palette.background.paper, fg: palette.common.white }
}

/**
 * Every palette key whose value is a color object (has a `.main`) — the built-in
 * intents (`primary`, `error`, …) plus any module-augmented ones (`purple`,
 * `rating1`, or a color an app adds via `declare module '@mui/material/styles'`).
 *
 * Derived from `Theme['palette']` so it tracks the palette automatically — never
 * hand-maintain a parallel union of color names.
 */
export type PaletteColorKey = {
  [K in keyof Theme['palette']]: Theme['palette'][K] extends { main: string } ? K : never
}[keyof Theme['palette']]

/**
 * The six anchors of the one gradient the design system owns (`rating1` best →
 * `rating6` worst). Excluded from {@link StatusColor} on purpose: a position on a ramp is
 * never hand-written as a color, it comes from a declared sequence — `registerEnumSet`'s
 * `grades` or `useRatingScale`.
 */
export type RatingColor = Extract<PaletteColorKey, `rating${number}`>

/**
 * Every status color in the design system — the soft palette a `<Chip>`,
 * `<Banner>`, or enum descriptor can take, minus the neutral `default` and the
 * rating anchors. Derived from `ChipProps['color']` so it tracks the augmented set
 * (`purple`/`blue`/`teal`, plus anything an app adds via module augmentation)
 * automatically — never hand-maintain a parallel union. The four MUI severities
 * (`success`/`info`/`warning`/`error`) are a subset, so a value can be narrowed
 * to `AlertColor` where severity-specific behavior is needed.
 */
export type StatusColor = Exclude<NonNullable<ChipProps['color']>, 'default' | RatingColor>

/**
 * Every color the soft chip/banner recipe paints: a semantic {@link StatusColor} the
 * caller chose, or a {@link RatingColor} a graded enum set resolved to.
 */
export type SoftColor = StatusColor | RatingColor
