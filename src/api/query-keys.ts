import type { AccountFilters } from '@src/types/account'
import type { ClientFilters } from '@src/types/client'
import type { PageRequest } from '@src/types/common'

// One factory per domain, gathered here: mutations invalidate other domains' keys (deleting a client invalidates its
// links, notifications…), and the API modules import each other's conversions; keys in the modules would form cycles.

export const clientQueryKeys = {
  all: ['clients'] as const,
  lists: () => [...clientQueryKeys.all, 'list'] as const,
  list: (filters: ClientFilters, page: PageRequest) => [...clientQueryKeys.lists(), filters, page] as const,
  /** Active and archived files together (`useSearchClients` with `includeArchived`). */
  searchAll: (search: string) => [...clientQueryKeys.lists(), 'searchAll', search] as const,
  items: () => [...clientQueryKeys.all, 'item'] as const,
  item: (clientId: string) => [...clientQueryKeys.items(), clientId] as const,
  mine: () => [...clientQueryKeys.all, 'mine'] as const,
  purgeCandidates: () => [...clientQueryKeys.all, 'purgeCandidates'] as const,
}

export const formTemplateQueryKeys = {
  all: ['formTemplates'] as const,
  lists: () => [...formTemplateQueryKeys.all, 'list'] as const,
  list: (filters: { includeArchived: boolean }) => [...formTemplateQueryKeys.lists(), filters] as const,
  item: (formTemplateId: string) => [...formTemplateQueryKeys.all, 'item', formTemplateId] as const,
}

export const documentQueryKeys = {
  all: ['documents'] as const,
  byClients: () => [...documentQueryKeys.all, 'byClient'] as const,
  byClient: (clientId: string) => [...documentQueryKeys.byClients(), clientId] as const,
  item: (documentId: string) => [...documentQueryKeys.all, 'item', documentId] as const,
  myIncomplete: () => [...documentQueryKeys.all, 'myIncomplete'] as const,
}

export const uploadedFileQueryKeys = {
  all: ['uploadedFiles'] as const,
  byClient: (clientId: string) => [...uploadedFileQueryKeys.all, 'byClient', clientId] as const,
}

export const clientLinkQueryKeys = {
  all: ['clientLinks'] as const,
  byClient: (clientId: string) => [...clientLinkQueryKeys.all, 'byClient', clientId] as const,
}

export const subscriptionQueryKeys = {
  all: ['subscriptions'] as const,
  byClient: (clientId: string) => [...subscriptionQueryKeys.all, 'byClient', clientId] as const,
}

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  unread: () => [...notificationQueryKeys.all, 'unread'] as const,
}

export const accountQueryKeys = {
  all: ['accounts'] as const,
  lists: () => [...accountQueryKeys.all, 'list'] as const,
  list: (filters: AccountFilters, page: PageRequest) => [...accountQueryKeys.lists(), filters, page] as const,
  item: (accountId: string) => [...accountQueryKeys.all, 'item', accountId] as const,
  blockedFilesOfAll: () => [...accountQueryKeys.all, 'blockedFiles'] as const,
  blockedFiles: (accountId: string) => [...accountQueryKeys.blockedFilesOfAll(), accountId] as const,
}

export const formShortcutQueryKeys = {
  all: ['formShortcuts'] as const,
  list: () => [...formShortcutQueryKeys.all, 'list'] as const,
  item: (formShortcutId: string) => [...formShortcutQueryKeys.all, 'item', formShortcutId] as const,
}

export const organismRoleQueryKeys = {
  all: ['organismRoles'] as const,
}
