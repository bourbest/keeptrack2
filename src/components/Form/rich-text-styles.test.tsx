// @vitest-environment jsdom
import { Box, createTheme, ThemeProvider } from '@mui/material'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { richTextContentSx } from './rich-text-styles'

const theme = createTheme()
// @ts-expect-error React's act flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true
let root: Root | undefined
afterEach(() => {
  root?.unmount()
  root = undefined
  document.body.innerHTML = ''
})

const render = (html: string) => {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() =>
    root!.render(
      <ThemeProvider theme={theme}>
        <Box sx={richTextContentSx} />
      </ThemeProvider>,
    ),
  )
  const content = host.firstElementChild as HTMLElement
  content.innerHTML = html
  return content
}

const style = (element: Element) => getComputedStyle(element)

describe('richTextContentSx', () => {
  it('styles the body text', () => {
    const content = render('<p>Texte</p>')
    expect(style(content).fontSize).toBe('16px')
    expect(style(content).fontFamily).toBe(theme.typography.body1.fontFamily)
    expect(style(content).overflowWrap).toBe('anywhere')
  })

  it('makes paragraphs compact and lists indented', () => {
    const content = render('<p>Texte</p><ul><li>Un</li></ul><ol><li>Deux</li></ol>')
    expect(style(content.querySelector('p')!).marginTop).toBe('0px')
    for (const list of Array.from(content.querySelectorAll('ul, ol'))) {
      expect(style(list).marginTop).toBe('0px')
      expect(style(list).paddingLeft).toBe(theme.spacing(3))
    }
  })

  it('colors links with the primary color', () => {
    const content = render('<p><a href="https://example.org">lien</a></p>')
    expect(style(content.querySelector('a')!).color).toBe('rgb(25, 118, 210)')
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("shifts a paragraph by Quill's indent %i, 3em (48px) each", (n) => {
    const content = render(`<p class="ql-indent-${n}">Texte</p>`)
    expect(style(content.querySelector('p')!).paddingLeft).toBe(`${n * 48}px`)
  })
})
