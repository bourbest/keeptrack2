import type { StoredNode } from '@keeptrack/shared/document-validation'
import type { Db, ObjectId } from 'mongodb'

// The production collections as the old server stored them (`../KeepTrack/client`: `modules/*/schema.js` transformed
// by sapin, `api/repository/`, `tools/revisions/`): ObjectId, Date, numeric `ListOption` ids. Frozen schema: a field may
// be added (marked "added"), never retyped. Legacy fields still present in production data are optional.

interface Timestamps {
  createdOn: Date
  modifiedOn: Date
}

/** Set from the signed-in user when a document or a file is created. */
interface Author {
  ownerId: ObjectId
  authorName: string
  authorRole: string | null
}

/**
 * A client file. Its values are the client form's fields, at the root of the document: a `date` field is a `Date` (or
 * null), see `valuesToDb`.
 */
export interface ClientFileDoc extends Timestamps {
  _id: ObjectId
  firstName: string
  lastName: string
  /** `firstName lastName`, kept for the name search (`fr` collation index); never sent. */
  fullName: string
  isArchived: boolean
  clientTypeId?: string
  acceptPublipostage?: boolean
  acceptPublipostageModifiedOn?: Date | null
  [field: string]: unknown
}

export type DocumentStatus = 'DRAFT' | 'COMPLETE'

/** A document filled from a template: `values` keyed by node id, `date` fields as `Date` (see `valuesToDb`). */
export interface ClientDocumentDoc extends Timestamps, Author {
  _id: ObjectId
  formId: ObjectId
  /**
   * An ObjectId only when the template is `clientLink: 'MANDATORY'`: for any other template the old server stored the
   * value as received (`buildSchemaForDocument` did not declare it, sapin kept it untouched): a string, null or nothing.
   * A filter on `clientId` must match both forms (`$in: [objectId, hexString]`).
   */
  clientId?: ObjectId | string | null
  status: DocumentStatus
  documentDate: Date
  values: Record<string, unknown>
  isArchived: boolean
  /** Legacy (filter of the old list route). */
  intervenantId?: ObjectId
}

export interface UserAccountDoc extends Timestamps {
  _id: ObjectId
  username: string
  /** bcrypt (the old server: cost 8, raised on sign-in to `BCRYPT_COST`); never sent. */
  passwordHash: string
  firstName: string
  lastName: string
  /** `firstName lastName` (the initial admin: `Administrateur`); never sent. */
  fullName: string
  organismRole: string | null
  roles: string[]
  isArchived: boolean
  /** Legacy: never written by this server; null or '' on some production accounts. */
  email?: string | null
  /** Added (12.4): a token issued before it is refused. */
  passwordChangedOn?: Date
}

export interface FormTemplateDoc {
  _id: ObjectId
  name: string
  isArchived: boolean
  isSystem?: boolean
  preventShortcut?: boolean
  /** Legacy. */
  preventReport?: boolean
  clientLink: 'NO_LINK' | 'MANDATORY'
  documentDate: 'USE_CREATION_DATE' | 'SET_BY_USER'
  documentStatus: 'NO_DRAFT' | 'USE_DRAFT'
  documentDateLabels: { fr: string; en: string }
  /** Stored as sent: no conversion (a `columnCount: '2'` stays a string). */
  fields: StoredNode[]
  /**
   * Dates. Absent on the client form created by initdb. The evolution note as initdb creates it (the old data file)
   * has ISO strings and a stray `id` field (its own id as a string); production's, saved since by the old editor (a
   * `replaceOne`), has Dates and no `id`.
   */
  createdOn?: Date | string
  modifiedOn?: Date | string
}

export interface UploadedFileDoc extends Timestamps, Author {
  _id: ObjectId
  clientId: ObjectId
  name: string
  /** `/public/uploaded-files/<a>/<b>/<id>.<ext>`, resolved under `UPLOAD_ROOT`. */
  uri: string
  documentDate: Date
  isArchived: boolean
  /** Added (12.8): MIME type recorded at upload. */
  mimeType?: string
}

export interface ClientLinkDoc extends Timestamps {
  _id: ObjectId
  clientId1: ObjectId
  clientId2: ObjectId
}

export interface ClientFeedSubscriptionDoc extends Timestamps {
  _id: ObjectId
  clientId: ObjectId
  userId: ObjectId
  fromDate: Date
  isArchived: boolean
}

export type NotificationType =
  | 'CLIENT_DOCUMENT_CREATED'
  | 'CLIENT_DOCUMENT_MODIFIED'
  | 'CLIENT_DOCUMENT_ARCHIVED'
  | 'CLIENT_ARCHIVED'
  | 'CLIENT_FILE_CREATED'
  | 'CLIENT_LINK_CREATED'

export interface NotificationDoc extends Timestamps {
  _id: ObjectId
  type: NotificationType
  clientId: ObjectId
  /** Null for a notification about a client or a link (the old server wrote `undefined`, stored as null). */
  formId: ObjectId | null
  userId: ObjectId
  /** The document, file or link the notification is about. */
  targetId: ObjectId
  isRead: boolean
  isArchived: boolean
}

export interface BlockedFileDoc extends Timestamps {
  _id: ObjectId
  userId: ObjectId
  clientId: ObjectId
}

export interface ListOptionDoc {
  /** Numeric, fixed by initdb (201…, 301…). */
  _id: number
  value: string
  listId: 'OrganismRole' | 'AppRole'
  name: string
}

export interface FormShortcutDoc extends Timestamps {
  _id: ObjectId
  formTemplateId: ObjectId
  labels: { fr: string; en: string }
  isArchived: boolean
}

/** One applied initdb revision. */
export interface DbRevisionDoc {
  _id: number
  /** ISO string: the old initdb stored `toISOString()`, not a Date. */
  appliedOn: string
  description: string
}

/** The typed collections of a database. */
export const collectionsOf = (db: Db) => ({
  clientFiles: db.collection<ClientFileDoc>('ClientFile'),
  clientDocuments: db.collection<ClientDocumentDoc>('ClientDocument'),
  userAccounts: db.collection<UserAccountDoc>('UserAccount'),
  formTemplates: db.collection<FormTemplateDoc>('FormTemplate'),
  uploadedFiles: db.collection<UploadedFileDoc>('UploadedFile'),
  clientLinks: db.collection<ClientLinkDoc>('ClientLink'),
  clientFeedSubscriptions: db.collection<ClientFeedSubscriptionDoc>('ClientFeedSubscription'),
  notifications: db.collection<NotificationDoc>('Notification'),
  blockedFiles: db.collection<BlockedFileDoc>('BlockedFile'),
  listOptions: db.collection<ListOptionDoc>('ListOption'),
  formShortcuts: db.collection<FormShortcutDoc>('FormShortcut'),
  dbRevisions: db.collection<DbRevisionDoc>('DbRevision'),
})

export type Collections = ReturnType<typeof collectionsOf>
