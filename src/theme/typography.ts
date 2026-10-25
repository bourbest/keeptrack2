import type { ThemeOptions } from '@mui/material'

const px = (size: number) => `${size / 16}rem`

// Compact productivity scale. Headings are semantic: h1 = page title, h2 = section, h3 = card title.
// Secondary text is body2 with `color="text.secondary"`; labels are subtitle2.
export const typography: ThemeOptions['typography'] = {
  fontFamily: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Arial', 'sans-serif'].join(','),
  fontSize: 14,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 700,
  h1: { fontSize: px(24), fontWeight: 600, lineHeight: 32 / 24, letterSpacing: '-0.01em' },
  h2: { fontSize: px(18), fontWeight: 600, lineHeight: 26 / 18 },
  h3: { fontSize: px(16), fontWeight: 600, lineHeight: 22 / 16 },
  h4: { fontSize: px(15), fontWeight: 600, lineHeight: 22 / 15 },
  h5: { fontSize: px(14), fontWeight: 600 },
  h6: { fontSize: px(14), fontWeight: 600 },
  subtitle1: { fontSize: px(14), fontWeight: 500 },
  subtitle2: { fontSize: px(13), fontWeight: 500 },
  body1: { fontSize: px(14), lineHeight: 20 / 14 },
  body2: { fontSize: px(13), lineHeight: 18 / 13 },
  button: { fontSize: px(14), fontWeight: 600, textTransform: 'none' },
  caption: { fontSize: px(12) },
  overline: { fontSize: px(11), fontWeight: 600, letterSpacing: '0.06em' },
}
