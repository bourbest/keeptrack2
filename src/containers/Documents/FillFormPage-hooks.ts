import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Entries in a row: `entry` keys the form, so a new one starts from the defaults (client cleared, today's date) after a
 * save or a reset; a reset with changes asks first.
 */
export const useQuickEntry = () => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const [entry, setEntry] = useState(0)

  const restart = useCallback(() => {
    setEntry((previous) => previous + 1)
    window.scrollTo(0, 0)
  }, [])

  const reset = useCallback(
    async (isDirty: boolean) => {
      const confirmed =
        !isDirty ||
        (await confirm({
          title: t('fillForm.resetTitle'),
          message: t('fillForm.resetMessage'),
          confirmLabel: t('fillForm.reset'),
          destructive: true,
        }))
      if (confirmed) restart()
    },
    [confirm, t, restart],
  )

  return { entry, restart, reset }
}
