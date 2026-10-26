import type { Theme } from '@mui/material'

/**
 * The light scheme forced when printing, whatever the chosen mode: its CSS variables re-applied to the root under
 * `@media print` (backgrounds are not printed, light text on white paper would be unreadable). The chosen mode is left
 * as is: the screen is unchanged.
 */
export const printColorSchemeStyles = (theme: Theme) => {
  // With class schemes, the light (default) scheme's sheet is keyed `:root, .light`.
  const lightSheet = theme
    .generateStyleSheets()
    .flatMap((sheet) => Object.entries(sheet))
    .find(([selector]) => selector.split(',').some((part) => part.trim() === '.light'))
  // `:root.dark` outranks `.dark`, wherever the sheets land in the cascade.
  return lightSheet ? { '@media print': { ':root.dark': lightSheet[1] as Record<string, unknown> } } : {}
}
