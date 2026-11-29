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
import { type Entity, toDate, toObjectId, toWire, type Writable } from './convert'

type Field<Doc> = Exclude<keyof Doc & string, '_id'>

/** `Omit` that keeps the known fields of a type with an index signature (`ClientFileDoc`). */
type Without<T, K extends PropertyKey> = { [P in keyof T as P extends K ? never : P]: T[P] }

interface CodecFields<Doc, Hidden, Derived> {
  /** Stored as ObjectId (null stays null). */
  objectIds?: readonly Field<Doc>[]
  /** Stored as Date (null stays null). */
  dates?: readonly Field<Doc>[]
  /** Stored, never sent. */
  hidden?: readonly Hidden[]
  /** Hidden fields recomputed on write from what is written. */
  derive?: { fields: readonly Derived[]; compute: (doc: Record<string, unknown>) => Record<string, unknown> }
}

/**
 * What `toDb` produces: the stored document, but for the hidden fields that are not derived (`passwordHash`), which
 * the caller adds itself.
 */
export type Stored<Doc, Hidden extends PropertyKey, Derived extends PropertyKey> = Without<
  Doc,
  Exclude<Hidden, Derived>
>

export interface Codec<Doc, Hidden extends PropertyKey, Derived extends PropertyKey> {
  /** A stored document on the wire. */
  fromDb: (doc: Doc) => Entity<Doc, Hidden>
  /** A whole entity (insert) or some of its fields (`$set`) as stored; `id` becomes `_id`. */
  toDb: {
    (entity: Writable<Doc, Hidden>): Stored<Doc, Hidden, Derived>
    (patch: Partial<Writable<Doc, Hidden>>): Partial<Stored<Doc, Hidden, Derived>>
  }
}

/** `codecFor<Doc>()({ … })`: the conversions of one collection (curried so `Hidden` and `Derived` are inferred). */
export const codecFor =
  <Doc extends { _id: unknown }>() =>
  <const Hidden extends Field<Doc> = never, const Derived extends Hidden = never>(
    fields: CodecFields<Doc, Hidden, Derived>,
  ): Codec<Doc, Hidden, Derived> => {
    const { objectIds, dates, hidden, derive } = fields
    const fromDb = (doc: Doc) => {
      const { _id, ...rest } = toWire(doc as Record<string, unknown>)
      hidden?.forEach((field) => delete rest[field])
      return { id: _id, ...rest } as Entity<Doc, Hidden>
    }
    const toDb = (entity: Record<string, unknown>) => {
      const { id, ...rest } = entity
      const doc: Record<string, unknown> =
        id === undefined ? rest : { _id: typeof id === 'string' ? toObjectId(id) : id, ...rest }
      objectIds?.forEach((field) => {
        if (doc[field] != null) doc[field] = toObjectId(doc[field])
      })
      dates?.forEach((field) => {
        if (doc[field] != null) doc[field] = toDate(doc[field])
      })
      return derive ? { ...doc, ...derive.compute(doc) } : doc
    }
    return { fromDb, toDb: toDb as Codec<Doc, Hidden, Derived>['toDb'] }
  }

/**
 * `fullName` (name search, `fr` collation) follows the names: writing only one of them would leave it stale, a
 * programming error.
 */
const fullName = {
  fields: ['fullName'] as const,
  compute: (doc: Record<string, unknown>) => {
    const { firstName, lastName } = doc
    if (firstName === undefined && lastName === undefined) return {}
    if (typeof firstName !== 'string' || typeof lastName !== 'string') {
      throw new Error('fullName: write firstName and lastName together')
    }
    return { fullName: `${firstName} ${lastName}` }
  },
}

const TIMESTAMPS = ['createdOn', 'modifiedOn'] as const

const clientDocumentFields = codecFor<ClientDocumentDoc>()({
  objectIds: ['formId', 'ownerId', 'intervenantId'],
  dates: [...TIMESTAMPS, 'documentDate'],
})

/** The template a document is written for: its `clientLink` decides how `clientId` is stored. */
interface DocumentTemplate {
  clientLink: FormTemplateDoc['clientLink']
}

type ClientDocumentStored = Stored<ClientDocumentDoc, never, never>

/**
 * `ClientDocument`: as the old server, `clientId` is stored as an ObjectId only for a `MANDATORY` template, as received
 * (string, null) otherwise. `toDb` therefore needs the document's template.
 */
const clientDocuments = {
  fromDb: clientDocumentFields.fromDb,
  toDb: ((entity: Partial<Writable<ClientDocumentDoc>>, { clientLink }: DocumentTemplate) => {
    const doc = clientDocumentFields.toDb(entity)
    if (clientLink === 'MANDATORY' && doc.clientId != null) doc.clientId = toObjectId(doc.clientId)
    return doc
  }) as {
    (entity: Writable<ClientDocumentDoc>, template: DocumentTemplate): ClientDocumentStored
    (patch: Partial<Writable<ClientDocumentDoc>>, template: DocumentTemplate): Partial<ClientDocumentStored>
  },
}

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
  clientDocuments,
  userAccounts: codecFor<UserAccountDoc>()({
    dates: TIMESTAMPS,
    // `passwordChangedOn`: the server's own bookkeeping (session recheck), not part of the contract.
    hidden: ['passwordHash', 'passwordChangedOn', 'fullName'],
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
