import { describe, expect, it } from 'vitest'
import { lightPalette } from './palette'
import { printColorSchemeStyles } from './print-color-scheme'
import { createAppTheme } from './theme'

describe('printColorSchemeStyles', () => {
  it('re-applies the light scheme to a dark root when printing', () => {
    const styles = printColorSchemeStyles(createAppTheme('fr')) as {
      '@media print': Record<string, Record<string, unknown>>
    }
    const css = styles['@media print'][':root.dark']

    expect(css.colorScheme).toBe('light')
    expect(css['--mui-palette-background-default']).toBe(lightPalette.background?.default)
  })
})
