// Single source of truth for the macOS check used by the shortcut module: it
// drives both the modifier matching (⌘ vs Ctrl) and the displayed key caps.
// Internal — not re-exported from the package.
export const isMac =
  typeof navigator !== 'undefined' && /Mac|iP(hone|ad|od)/.test(navigator.userAgent)
