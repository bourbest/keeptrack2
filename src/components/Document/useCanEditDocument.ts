import { useAuth } from '@src/contexts/auth-context'
import type { ClientDocument } from '@src/types/client-document'
import { useCallback } from 'react'
import { canEditDocument } from './document-rights'

/** Whether the signed-in user may change or delete a document (the server's rule, `canEditDocument`). */
export const useCanEditDocument = () => {
  const { user } = useAuth()
  return useCallback(
    (document: Pick<ClientDocument, 'formId' | 'status' | 'ownerId'>) => !!user && canEditDocument(document, user),
    [user],
  )
}
