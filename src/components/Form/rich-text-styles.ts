import type { SxProps, Theme } from '@mui/material'

const INDENTS = [1, 2, 3, 4, 5, 6, 7, 8]

/**
 * Rich text content, in the editor and in read-only views (lists converted by `fromQuillHtml`): compact paragraphs and
 * Quill's paragraph indents.
 */
export const richTextContentSx = {
  typography: 'body1',
  overflowWrap: 'anywhere',
  '& p': { my: 0 },
  '& ul, & ol': { my: 0, pl: 3 },
  '& a': { color: 'primary.main' },
  ...Object.fromEntries(INDENTS.map((n) => [`& .ql-indent-${n}`, { pl: `${n * 3}em` }])),
} satisfies SxProps<Theme>
