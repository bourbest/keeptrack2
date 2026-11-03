import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { useGetClient } from '@src/api/client-api'
import { useGetClientLinks } from '@src/api/client-link-api'
import { useGetClientDocuments } from '@src/api/document-api'
import { useGetFormTemplate, useGetFormTemplates } from '@src/api/form-template-api'
import { useGetOrganismRoles } from '@src/api/organism-role-api'
import { useCallback, useMemo } from 'react'
import { getPrintSections } from './client-print'

/**
 * Everything the file's print shows, `isReady` once all of it is loaded (printing earlier would come out incomplete).
 * The first failure is `error`, with the `retry` of its query. The links are read again by the summary's card.
 */
export const useClientPrintData = (clientId: string) => {
  const client = useGetClient(clientId)
  const clientTemplate = useGetFormTemplate(CLIENT_FORM_ID)
  const links = useGetClientLinks(clientId)
  const documents = useGetClientDocuments(clientId)
  // Archived ones included: a document can come from an archived template.
  const templates = useGetFormTemplates({ includeArchived: true })
  const roles = useGetOrganismRoles()
  const queries = [client, clientTemplate, links, documents, templates, roles]
  const failed = queries.find((query) => query.error)
  const sections = useMemo(
    () => documents.data && templates.data && getPrintSections(documents.data, templates.data),
    [documents.data, templates.data],
  )

  return {
    client: client.data,
    clientTemplate: clientTemplate.data,
    sections,
    isReady: queries.every((query) => query.isSuccess),
    error: failed?.error ?? null,
    retry: useCallback(() => void failed?.refetch(), [failed]),
  }
}
