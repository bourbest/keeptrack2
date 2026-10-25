import { useCreateClientLink, useDeleteClientLinks } from '@src/api/client-link-api'
import { useConfirmDialog } from '@src/components/Dialog/useConfirmDialog'
import { useFormDialog } from '@src/components/Dialog/useFormDialog'
import type { Client } from '@src/types/client'
import type { ClientLink } from '@src/types/client-link'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { isLinkable } from '../client-content'
import { clientLinkSchema } from './client-link-schema'
import ControlledClientSearch from '@src/components/Client/ControlledClientSearch'

/** Asks for another file and links it to this one; the file itself and the files already linked are not offered. */
export const useAddClientLink = (clientId: string, links: readonly ClientLink[]) => {
  const { t } = useTranslation()
  const openForm = useFormDialog()
  const { mutateAsync: createLink } = useCreateClientLink()

  return useCallback(async () => {
    const linkedIds = new Set(links.map((link) => link.otherClientId))
    const getDisabledReason = (client: Client) => {
      if (isLinkable(client.id, clientId, linkedIds)) return null
      return client.id === clientId ? t('clients.links.self') : t('clients.links.alreadyLinked')
    }
    await openForm({
      title: t('clients.links.addTitle'),
      schema: clientLinkSchema,
      submitLabel: t('clients.links.create'),
      successMessage: t('clients.links.created'),
      onSubmit: ({ client }) => createLink({ clientId, otherClientId: client.id }),
      children: ({ control }) => (
        <ControlledClientSearch
          control={control}
          name="client"
          label={t('clients.links.otherFile')}
          getDisabledReason={getDisabledReason}
        />
      ),
    })
  }, [t, openForm, createLink, clientId, links])
}

/** Removes a link once confirmed; both files stay. */
export const useRemoveClientLink = () => {
  const { t } = useTranslation()
  const confirm = useConfirmDialog()
  const { mutate: deleteLinks } = useDeleteClientLinks()

  return useCallback(
    async (link: ClientLink, otherName: string) => {
      const confirmed = await confirm({
        title: t('clients.links.removeTitle', { name: otherName }),
        message: t('clients.links.removeMessage'),
        confirmLabel: t('clients.links.remove'),
        destructive: true,
      })
      if (confirmed) deleteLinks([link])
    },
    [confirm, t, deleteLinks],
  )
}
