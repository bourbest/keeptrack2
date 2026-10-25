// The mock server's storage: the old Mongo collections as JSON (ids are strings, dates ISO strings). These are the
// server's types, deliberately separate from the DTOs of the API modules, like a real backend's schema would be.

export type Iso = string

export interface Stored {
  id: string
  [key: string]: unknown
}

export interface Timestamped extends Stored {
  createdOn: Iso
  modifiedOn: Iso
}

export interface StoredNode {
  id: string
  controlType: string
  parentId: string
  order: number | string
  [key: string]: unknown
}

export interface StoredFormTemplate extends Timestamped {
  name: string
  isArchived: boolean
  isSystem?: boolean
  clientLink: 'NO_LINK' | 'MANDATORY'
  documentDate: 'USE_CREATION_DATE' | 'SET_BY_USER'
  documentStatus: 'NO_DRAFT' | 'USE_DRAFT'
  documentDateLabels: { fr: string; en: string }
  preventShortcut?: boolean
  fields: StoredNode[]
}

export interface StoredClient extends Timestamped {
  isArchived: boolean
  firstName: string
  lastName: string
  acceptPublipostageModifiedOn?: Iso | null
}

export interface Author {
  ownerId: string
  authorName: string
  authorRole: string | null
}

export interface StoredDocument extends Timestamped, Author {
  formId: string
  clientId: string | null
  status: 'DRAFT' | 'COMPLETE'
  documentDate: Iso
  values: Record<string, unknown>
  isArchived: boolean
}

export interface StoredFile extends Timestamped, Author {
  clientId: string
  name: string
  uri: string
  documentDate: Iso
  isArchived: boolean
}

export interface StoredLink extends Timestamped {
  clientId1: string
  clientId2: string
}

export interface StoredSubscription extends Timestamped {
  clientId: string
  userId: string
  fromDate: Iso
  isArchived: boolean
}

export interface StoredNotification extends Timestamped {
  type: string
  clientId: string
  formId: string | null
  userId: string
  targetId: string
  isRead: boolean
  isArchived: boolean
}

export interface StoredAccount extends Timestamped {
  username: string
  /** Mock only: in clear, never sent (the real server keeps a bcrypt `passwordHash`). */
  password: string
  firstName: string
  lastName: string
  organismRole: string | null
  roles: string[]
  isArchived: boolean
}

export interface StoredBlockedFile extends Timestamped {
  userId: string
  clientId: string
}

export interface StoredFormShortcut extends Timestamped {
  formTemplateId: string
  labels: { fr: string; en: string }
  isArchived: boolean
}

export interface StoredListOption {
  id: number
  value: string
  listId: 'OrganismRole' | 'AppRole'
  name: string
}

export interface MockDatabase {
  formTemplates: StoredFormTemplate[]
  clients: StoredClient[]
  documents: StoredDocument[]
  files: StoredFile[]
  links: StoredLink[]
  subscriptions: StoredSubscription[]
  notifications: StoredNotification[]
  accounts: StoredAccount[]
  blockedFiles: StoredBlockedFile[]
  formShortcuts: StoredFormShortcut[]
  listOptions: StoredListOption[]
}
