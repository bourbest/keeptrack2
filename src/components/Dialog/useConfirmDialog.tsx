import { Button, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useOpenDialog } from '@src/contexts/dialog-context'
import { useCallback, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export interface ConfirmDialogOptions {
  title: ReactNode
  message?: ReactNode
  /** Defaults to "Confirm". */
  confirmLabel?: string
  /** Red confirm button, for deletions and other irreversible actions. */
  destructive?: boolean
}

/** `confirm(options)` resolves `true` on confirm, `false` on cancel or dismiss. */
export const useConfirmDialog = () => {
  const { t } = useTranslation()
  const openDialog = useOpenDialog()

  return useCallback(
    async ({ title, message, confirmLabel, destructive = false }: ConfirmDialogOptions) =>
      (await openDialog<boolean>((close) => (
        <>
          <DialogTitle>{title}</DialogTitle>
          {!!message && (
            <DialogContent>
              <DialogContentText>{message}</DialogContentText>
            </DialogContent>
          )}
          <DialogActions>
            <Button onClick={() => close(false)}>{t('common.cancel')}</Button>
            <Button variant="contained" color={destructive ? 'error' : 'primary'} onClick={() => close(true)} autoFocus>
              {confirmLabel ?? t('common.confirm')}
            </Button>
          </DialogActions>
        </>
      ))) ?? false,
    [openDialog, t],
  )
}
