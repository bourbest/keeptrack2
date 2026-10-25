import { useDeleteFormShortcuts } from '@src/api/form-shortcut-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

/** Deletes the checked shortcuts once confirmed, then clears the selection. */
export const useDeleteSelectedShortcuts = (selectedIds: ReadonlySet<string>, clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: deleteShortcuts, isPending: isDeleting } = useDeleteFormShortcuts()

  const onDelete = useCallback(async () => {
    const count = selectedIds.size
    const confirmed = await confirm({
      title: t('formShortcuts.deleteTitle', { count }),
      message: t('formShortcuts.deleteMessage', { count }),
      confirmLabel: t('common.delete'),
      destructive: true,
    })
    if (confirmed) deleteShortcuts([...selectedIds], { onSuccess: clearSelection })
  }, [confirm, t, deleteShortcuts, selectedIds, clearSelection])

  return { onDelete, isDeleting }
}
