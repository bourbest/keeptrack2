/**
 * Icon size scale — the single source shared by the `<Icon>` wrapper and the
 * `MuiIconButton` override (which auto-sizes its lucide child), so the two can't
 * drift. `xs`–`xl` are fixed px; `inherit` scales to the surrounding text (`1em`,
 * like MUI `SvgIcon`'s `fontSize="inherit"`).
 */
export type IconSize = 'inherit' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export const ICON_SIZES: Record<IconSize, number | string> = {
  inherit: '1em',
  xs: 14,
  sm: 16,
  md: 19,
  lg: 32,
  xl: 48,
}
