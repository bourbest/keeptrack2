import type { Components, Theme } from '@mui/material'
import { EDGED_HEADER_CLASS, surfaceGutter } from '../surface'

export const MuiCardContent: Components<Theme>['MuiCardContent'] = {
  styleOverrides: {
    root: ({ theme }) => ({
      padding: surfaceGutter(theme),
      // MUI's own root adds `&:last-child { padding-bottom: 24 }` — a selector, so it
      // outranks the plain `padding` above. Restate the gutter to neutralize it.
      '&:last-child': { paddingBottom: surfaceGutter(theme) },
      // Adjacent sibling: a content band that follows a header on the same card.
      // The header already spends its own padding below the title, so that is the
      // whole gap — the content adds none of its own on top. Not after a header that
      // draws an edge, where that padding sits above the line instead.
      [`.MuiCardHeader-root:not(.${EDGED_HEADER_CLASS}) + &`]: { paddingTop: 0 },
    }),
  },
}
