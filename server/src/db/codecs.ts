import type {
  BlockedFileDoc,
  ClientDocumentDoc,
  ClientFeedSubscriptionDoc,
  ClientFileDoc,
  ClientLinkDoc,
  DbRevisionDoc,
  FormShortcutDoc,
  FormTemplateDoc,
  ListOptionDoc,
  NotificationDoc,
  UploadedFileDoc,
  UserAccountDoc,
} from './collections'
import { type Entity, toDate, toObjectId, toWire } from './convert'

type Field<Doc> = Exclude<keyof Doc & string, '_id'>

interface CodecFields<Doc, Hidden> {
  /** Stored as ObjectId (null stays null). */
  objectIds?: readonly Field<Doc>[]
  /** Stored as Date (null stays null). */
  dates?: readonly Field<Doc>[]
  /** Stored, never sent. */
  hidden?: readonly Hidden[]
  /** Derived fields, recomputed on write from what is written. */
  derive?: (doc: Record<string, unknown>) => Record<string, unknown>
}

export interface Codec<Doc, Hidden extends PropertyKey> {
  /** A stored document on the wire. */
  fromDb: (doc: Doc) => Entity<Doc, Hidden>
  /** A whole entity (insert) or some of its fields (`$set`) as stored; `id` becomes `_id`. */
  toDb: {
    (entity: Entity<Doc, Hidden>): Doc
    (patch: Partial<Entity<Doc, Hidden>>): Partial<Doc>
  }
}

/** `codecFor<Doc>()({ … })`: the conversions of one collection (curried so `Hidden` is inferred). */
export const codecFor =
  <Doc extends { _id: unknown }>() =>
  <const Hidden extends Field<Doc> = never>(fields: CodecFields<Doc, Hidden>): Codec<Doc, Hidden> => {
    const { objectIds = [], dates = [], hidden = [], derive } = fields
    const fromDb = (doc: Doc) => {
      const { _id, ...rest } = toWire(doc as Record<string, unknown>)
      for (const field of hidden) delete rest[field]
      return { id: _id, ...rest } as Entity<Doc, Hidden>
    }
    const toDb = (entity: Record<string, unknown>) => {
      const { id, ...rest } = entity
      const doc: Record<string, unknown> =
        id === undefined ? rest : { _id: typeof id === 'string' ? toObjectId(id) : id, ...rest }
      for (const field of objectIds) if (doc[field] != null) doc[field] = toObjectId(doc[field])
      for (const field of dates) if (doc[field] != null) doc[field] = toDate(doc[field])
      return derive ? { ...doc, ...derive(doc) } : doc
    }
    return { fromDb, toDb: toDb as Codec<Doc, Hidden>['toDb'] }
  }

/** `fullName` (name search, `fr` collation) follows the names, when both are written. */
const fullName = (doc: Record<string, unknown>) =>
  typeof doc.firstName === 'string' && typeof doc.lastName === 'string'
    ? { fullName: `${doc.firstName} ${doc.lastName}` }
    : {}

const TIMESTAMPS = ['createdOn', 'modifiedOn'] as const

/**
 * Per collection, the fields the old server stored as ObjectId or Date. Template values (`ClientDocument.values`, the
 * client form's fields of a `ClientFile`) depend on the template: convert them with `valuesToDb` first.
 */
export const codecs = {
  clientFiles: codecFor<ClientFileDoc>()({
    dates: [...TIMESTAMPS, 'acceptPublipostageModifiedOn'],
    hidden: ['fullName'],
    derive: fullName,
  }),
  clientDocuments: codecFor<ClientDocumentDoc>()({
    objectIds: ['formId', 'clientId', 'ownerId', 'intervenantId'],
    dates: [...TIMESTAMPS, 'documentDate'],
  }),
  userAccounts: codecFor<UserAccountDoc>()({
    dates: [...TIMESTAMPS, 'passwordChangedOn'],
    hidden: ['passwordHash', 'fullName'],
    derive: fullName,
  }),
  formTemplates: codecFor<FormTemplateDoc>()({ dates: TIMESTAMPS }),
  uploadedFiles: codecFor<UploadedFileDoc>()({
    objectIds: ['clientId', 'ownerId'],
    dates: [...TIMESTAMPS, 'documentDate'],
  }),
  clientLinks: codecFor<ClientLinkDoc>()({ objectIds: ['clientId1', 'clientId2'], dates: TIMESTAMPS }),
  clientFeedSubscriptions: codecFor<ClientFeedSubscriptionDoc>()({
    objectIds: ['clientId', 'userId'],
    dates: [...TIMESTAMPS, 'fromDate'],
  }),
  notifications: codecFor<NotificationDoc>()({
    objectIds: ['clientId', 'formId', 'userId', 'targetId'],
    dates: TIMESTAMPS,
  }),
  blockedFiles: codecFor<BlockedFileDoc>()({ objectIds: ['userId', 'clientId'], dates: TIMESTAMPS }),
  listOptions: codecFor<ListOptionDoc>()({}),
  formShortcuts: codecFor<FormShortcutDoc>()({ objectIds: ['formTemplateId'], dates: TIMESTAMPS }),
  /** `appliedOn` stays an ISO string, as the old initdb wrote it. */
  dbRevisions: codecFor<DbRevisionDoc>()({}),
}
