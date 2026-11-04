import { CLIENT_FORM_ID } from '@keeptrack/shared/system-forms'
import { passwordFields } from '../../../server/src/auth/passwords'
import { codecs } from '../../../server/src/db/codecs'
import type { Collections, NotificationType } from '../../../server/src/db/collections'
import { valuesToDb } from '../../../server/src/db/convert'
import type { MockDatabase, StoredFormTemplate } from '../../../src/api/mock/schema'
import { createSeed } from '../../../src/api/mock/seed/seed'

// The mock's seed (src/api/mock/seed) as the old server stores it, through the server's own codecs: ObjectId, Date,
// `fullName`, template values (`date` fields), a document's `clientId` by its template's `clientLink`, bcrypt hashes.

/** The collections a reset fills; `DbRevision` stays as initdb wrote it. */
export type SeededCollection = Exclude<keyof Collections, 'dbRevisions'>

export type SeedDocuments = Record<SeededCollection, unknown[]>

/**
 * One bcrypt hash per distinct password: the seed's accounts share theirs. Without `passwordChangedOn`, as the
 * accounts production has: the setup project's session must outlive the session recheck of every later reset.
 */
const hasher = () => {
  const hashes = new Map<string, Promise<string>>()
  return (password: string) => {
    if (!hashes.has(password))
      hashes.set(
        password,
        passwordFields(password).then(({ passwordHash }) => passwordHash),
      )
    return hashes.get(password)!
  }
}

/**
 * The client form as initdb (and production) store it: without `createdOn` / `modifiedOn`. The mock gives every
 * template both.
 */
const asStoredTemplate = (template: StoredFormTemplate) => {
  if (template.id !== CLIENT_FORM_ID) return codecs.formTemplates.toDb(template)
  const { createdOn: _created, modifiedOn: _modified, ...clientForm } = template
  return codecs.formTemplates.toDb(clientForm)
}

/** Converts `seed` (default: a fresh `createSeed()`) to the stored documents of each collection. */
export const seedDocuments = async (seed: MockDatabase = createSeed()): Promise<SeedDocuments> => {
  const templates = new Map(seed.formTemplates.map((template) => [template.id, template]))
  const templateOf = (id: string) => {
    const template = templates.get(id)
    if (!template) throw new Error(`seed: unknown template ${id}`)
    return template
  }
  const clientForm = templateOf(CLIENT_FORM_ID)
  const passwordHash = hasher()

  return {
    formTemplates: seed.formTemplates.map(asStoredTemplate),
    clientFiles: seed.clients.map((client) => codecs.clientFiles.toDb(valuesToDb(clientForm.fields, client))),
    clientDocuments: seed.documents.map((document) => {
      const template = templateOf(document.formId)
      const values = valuesToDb(template.fields, document.values)
      return codecs.clientDocuments.toDb({ ...document, values }, template)
    }),
    uploadedFiles: seed.files.map((file) => codecs.uploadedFiles.toDb(file)),
    clientLinks: seed.links.map((link) => codecs.clientLinks.toDb(link)),
    clientFeedSubscriptions: seed.subscriptions.map((subscription) =>
      codecs.clientFeedSubscriptions.toDb(subscription),
    ),
    notifications: seed.notifications.map((notification) =>
      codecs.notifications.toDb({ ...notification, type: notification.type as NotificationType }),
    ),
    userAccounts: await Promise.all(
      seed.accounts.map(async ({ password, ...account }) => ({
        ...codecs.userAccounts.toDb(account),
        passwordHash: await passwordHash(password),
      })),
    ),
    blockedFiles: seed.blockedFiles.map((blocked) => codecs.blockedFiles.toDb(blocked)),
    formShortcuts: seed.formShortcuts.map((shortcut) => codecs.formShortcuts.toDb(shortcut)),
    listOptions: seed.listOptions.map((option) => codecs.listOptions.toDb(option)),
  }
}
