import type { AlertColor } from '@mui/material'
import { createContext, use } from 'react'

export type ShowSnackbar = (message: string, severity?: AlertColor) => void

export const SnackbarContext = createContext<ShowSnackbar | null>(null)

export const useSnackbar = (): ShowSnackbar => {
  const ctx = use(SnackbarContext)
  if (!ctx) throw new Error('useSnackbar was used outside of a <SnackbarProvider>.')
  return ctx
}
