import { createContext } from 'react'

/**
 * `true` when the subtree is rendered inside a dialog (`DialogProvider` wraps each
 * `DialogHost` with it). Lets the page-action slot refuse a claim from inside a
 * dialog — a dialog pins its own footer, and a form in one should be a
 * `useFormDialog`.
 *
 * Lives beside the page-action slot rather than in `dialog/` because suppressing
 * the pin is the only thing that reads it, and because `dialog` already imports
 * `dashboard` while `dashboard` imports neither `dialog` nor `Form` — so the edge
 * stays one-way. Internal — not part of the public API.
 */
export const DialogBoundaryContext = createContext(false)
