import { useGetMyIncompleteDocuments } from '@src/api/document-api'
import { useGetFormTemplates } from '@src/api/form-template-api'

/**
 * The user's drafts, the oldest first (the query result as is), and their templates' names, archived templates
 * included: a draft may outlive its template.
 */
export const useIncompleteDocuments = () => {
  const query = useGetMyIncompleteDocuments()
  const { data: templates } = useGetFormTemplates({ includeArchived: true })
  return {
    documents: query.data?.toSorted((a, b) => a.createdOn.getTime() - b.createdOn.getTime()),
    query,
    templateName: (formId: string) => templates?.find((template) => template.id === formId)?.name ?? '',
  }
}
