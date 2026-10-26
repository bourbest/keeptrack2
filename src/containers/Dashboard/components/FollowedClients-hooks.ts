import { useGetMyClients } from '@src/api/client-api'
import { clientPaths } from '@src/containers/Clients/client-paths'
import type { Client } from '@src/types/client'
import type { NotificationCategory } from '@src/types/notification'
import { useTranslation } from 'react-i18next'

/** Where a dashboard line leads: the tab that lists its notes, documents or files; the file for links. */
export const CATEGORY_PATHS: Record<NotificationCategory, (clientId: string) => string> = {
  newNotes: clientPaths.notes,
  updatedNotes: clientPaths.notes,
  newDocuments: clientPaths.documents,
  updatedDocuments: clientPaths.documents,
  newFiles: clientPaths.files,
  newLinks: clientPaths.detail,
}

/** The files the user follows, by first name then last name in the app's language (the query result as is). */
export const useFollowedClients = () => {
  const { i18n } = useTranslation()
  const query = useGetMyClients()
  const collator = new Intl.Collator(i18n.resolvedLanguage)
  const byName = (a: Client, b: Client) =>
    collator.compare(a.values.firstName, b.values.firstName) || collator.compare(a.values.lastName, b.values.lastName)
  return { clients: query.data?.toSorted(byName), query }
}
