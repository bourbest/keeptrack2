import { useBlockFile, useUnblockFiles } from '@src/api/account-api'
import ControlledClientSearch from '@src/components/Client/ControlledClientSearch'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useFormDialog } from '@src/components/Dialog/useFormDialog'
import type { BlockedFile } from '@src/types/account'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { getBlockedClientIds } from './account-rules'
import { blockFileSchema } from './components/block-file-schema'

/** Asks for a file, archived ones included, and blocks it; the files already blocked are shown but not offered. */
export const useBlockFileDialog = (accountId: string, blockedFiles: readonly BlockedFile[]) => {
  const { t } = useTranslation()
  const openForm = useFormDialog()
  const { mutateAsync: blockFile } = useBlockFile(accountId)

  return useCallback(async () => {
    const blockedIds = getBlockedClientIds(blockedFiles)
    await openForm({
      title: t('blockedFiles.add'),
      schema: blockFileSchema,
      submitLabel: t('blockedFiles.add'),
      successMessage: t('blockedFiles.blocked'),
      onSubmit: ({ client }) => blockFile(client.id),
      children: ({ control }) => (
        <ControlledClientSearch
          control={control}
          name="client"
          label={t('blockedFiles.file')}
          includeArchived
          getDisabledReason={(client) => (blockedIds.has(client.id) ? t('blockedFiles.alreadyBlocked') : null)}
        />
      ),
    })
  }, [t, openForm, blockFile, blockedFiles])
}

/** Unblocks the checked files once confirmed, then clears the selection. */
export const useUnblockSelected = (accountId: string, selectedIds: ReadonlySet<string>, clearSelection: () => void) => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: unblock, isPending: isUnblocking } = useUnblockFiles(accountId)

  const onUnblock = useCallback(async () => {
    const count = selectedIds.size
    const confirmed = await confirm({
      title: t('blockedFiles.unblockTitle', { count }),
      message: t('blockedFiles.unblockMessage', { count }),
      confirmLabel: t('blockedFiles.unblock'),
    })
    if (confirmed) unblock([...selectedIds], { onSuccess: clearSelection })
  }, [confirm, t, unblock, selectedIds, clearSelection])

  return { onUnblock, isUnblocking }
}
