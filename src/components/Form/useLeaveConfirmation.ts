import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker, type BlockerFunction } from 'react-router'

/**
 * Asks before leaving the page (link, back button) while `shouldConfirm()` is true, read at navigation time. Changes of
 * search or hash only stay on the page. Closing the tab is not covered.
 */
export const useLeaveConfirmation = (shouldConfirm: () => boolean) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const blocker = useBlocker(
    useCallback<BlockerFunction>(
      ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && shouldConfirm(),
      [shouldConfirm],
    ),
  )

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    void confirm({
      title: t('dialog.unsavedTitle'),
      message: t('dialog.unsavedMessage'),
      confirmLabel: t('dialog.discard'),
      destructive: true,
    }).then((leave) => (leave ? blocker.proceed() : blocker.reset()))
  }, [blocker, confirm, t])
}
