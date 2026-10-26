import { usePurgeClients } from '@src/api/client-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

/** Deletes the purge candidates for good, once confirmed with their count. */
export const usePurge = (count: number) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: purge, isPending: isPurging, error } = usePurgeClients()

  const onPurge = useCallback(async () => {
    const confirmed = await confirm({
      title: t('purge.confirmTitle', { count }),
      message: t('purge.confirmMessage'),
      confirmLabel: t('purge.purge'),
      destructive: true,
    })
    if (confirmed) purge()
  }, [confirm, t, count, purge])

  return { onPurge, isPurging, error }
}
