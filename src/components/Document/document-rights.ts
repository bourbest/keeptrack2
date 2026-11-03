import { EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { ClientDocument } from '@src/types/client-document'
import type { User } from '@src/types/user'

/**
 * The server's rule for changing or deleting a document: a completed evolution note, its author only; any other
 * document, its author or whoever manages client files.
 */
export const canEditDocument = (
  document: Pick<ClientDocument, 'formId' | 'status' | 'ownerId'>,
  user: Pick<User, 'id' | 'permissions'>,
) => {
  const isAuthor = document.ownerId === user.id
  if (document.formId === EVOLUTIVE_NOTE_FORM_ID && document.status === 'complete') return isAuthor
  return isAuthor || user.permissions.includes('clientFiles.access')
}
