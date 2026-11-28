# Server

**When to read:** writing or changing code in `server/`: a route, a Mongo read or write, an error, a setting, a test; changing the deployment or the production counts.

## Rules

### Layout

| Path                         | Holds                                                                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                | Reads the config, builds the app, listens, closes on `SIGINT` / `SIGTERM`. Nothing else                                                                                                                           |
| `src/app.ts`                 | `buildApp(config)`: Fastify, zod type provider, error handler, helmet, cookie, Mongo, static, routes                                                                                                              |
| `src/api.ts`                 | `apiRoutes(config, sessions)`: the `/api` scope, its session hook, every domain module registered in it                                                                                                           |
| `src/auth/`                  | `session.ts` (JWT cookie, recheck, `requireSession`), `guards.ts` (permissions, blocked files), `passwords.ts`                                                                                                    |
| `src/config.ts`              | The environment variables (zod), `loadConfig(env)`; in `src/`, only `main.ts` reads `process.env`                                                                                                                 |
| `src/errors.ts`              | `HttpError` and its helpers, the error handler, the JSON 404                                                                                                                                                      |
| `src/lists.ts`               | Lists and batches: `pageOptions`, `findPage`, `archivedFilter`, `startsWith`, `zBooleanParam`, `idsFromBody`, `setArchived`                                                                                       |
| `src/schemas.ts`             | Route schemas shared by the modules: `idParams`, `requiredText`                                                                                                                                                   |
| `src/sanitize-html.ts`       | `sanitizeHtml`: stored HTML (paragraph labels, rich text values) on write                                                                                                                                         |
| `src/static.ts`              | `STATIC_DIR` and the SPA fallback                                                                                                                                                                                 |
| `src/db/`                    | `collections.ts` (stored types, `collectionsOf`), `convert.ts` (`idForms`, `objectIdOf`, `isStorableKey`…), `codecs.ts`, `mongo.ts`                                                                               |
| `src/<domain>/`              | One module per domain (`accounts/`, `clients/`, `documents/`…): `routes.ts` and its test, rules                                                                                                                   |
| `src/notifications/`         | `routes.ts` (the user's own); `notify.ts`: `notifyFollowers` (created by a change), `deleteNotificationsOf` (with their target)                                                                                   |
| `src/uploaded-files/`        | `routes.ts` (metadata, upload), `content.ts` (contents under their `uri`, outside `/api`), `storage.ts` (paths, write, removal)                                                                                   |
| `src/reports/`               | Excel files: `routes.ts` (`/reports/generate`, `/reports/client-list`), `columns.ts` (a template's columns and cells), `plain-text.ts` (`htmlToText`: rich text as a cell's text), `workbook.ts` (`sendWorkbook`) |
| `src/content-disposition.ts` | `attachment(filename)`: `Content-Disposition` of a download (`filename*=UTF-8''…`, RFC 5987)                                                                                                                      |
| `src/testing/`               | Test infrastructure (`mongod` 4.0, `setupTestApp`, `setupTestDb`, `testAccounts`, `signIn`, `testClient…`, `testDocument…`, `testFile`); `seed/`: the dev and E2E seed (`createSeed`, `loadSeed`)                 |
| `src/initdb/`                | `initdb.ts` (`runInitDb(db, log)`, the chain), `revisions/` (one file each), `data/`, `main.ts` (CLI)                                                                                                             |
| `scripts/dev.ts`             | `pnpm dev:server`: local `mongod` with persistent data, initdb, the seed for a new database, then the server in watch mode; `dev-reset.ts`: `pnpm dev:reset`; `dev-db.ts`: their paths                            |
| `scripts/prod-counts.js`     | Counts of the production database (legacy `mongo` shell, ES5, read-only, numbers only); its test `prod-counts.test.ts`                                                                                            |

- Routes are registered under `API_PREFIX` (`/api`) by `apiRoutes` (`src/api.ts`): a module is a plugin factory taking what it needs (`authRoutes(sessions, { signInRateLimit })`), registered there with `await api.register(…)`. A handler gets the database from `app` (`app.collections`), never from a module-level singleton. A plugin with nothing to await takes the callback form `(scope, _options, done) => { …; done() }` (lint: `require-await`).
- No `use` prefix on server functions: the frontend's React lint rules see the whole workspace.
- `@keeptrack/shared` is bundled into `dist/main.js` and `dist/initdb.js` (`tsdown.config.ts`, `deps.alwaysBundle`); every other dependency stays external.

### Routes

- `async` handlers that return the body or throw; `reply` only for a status (`reply.status(204)`), headers or a stream.
- Every input through a zod schema on the route (`schema: { params, querystring, body }`): the type provider types `request.*`. Ids with `zObjectId` (an `ObjectId` reaches the handler); `/:id` with `idParams`, a non-blank text with `requiredText` (`src/schemas.ts`).
- The contract is the old Express API as the MSW mock reproduced it until step 14 (paths, verbs, bodies, statuses, messages); the server is now its only reference. "As the mock" in comments refers to that contract.
- A list answers `{ totalCount, entities }` (`findPage`): its querystring schema is a `z.looseObject` of its filters (`zBooleanParam` for `isArchived`, `includeArchived`: 400 `Invalid filters parameters`), the rest goes to `pageOptions(request.query, sorts)` (`page`, `limit` ≤ 1000, absent = all; `sortby` among the route's `sorts`, lowercase → stored field; else 400 `Invalid pagination parameters`). Archived ones excluded unless asked (`archivedFilter`); name searches with `startsWith(field, contains)`.
- A batch (archive, restore, delete) takes the ids as the body's array (`idsFromBody`: 400 `no ids provided in the body`) and answers 204 without a body; archive / restore with `setArchived(collection, ids, value)`.
- HTML a client stores (a paragraph's labels, rich text values) goes through `sanitizeHtml` on write; a template's values with `sanitizeRichTextValues(fields, values)`.
- Template values (a client file's, a document's): `validateValues` (`shared/`, 400 by field), then `valuesToDb`, then `sanitizeRichTextValues`. A field a body may add (a client file's values are its root fields; a document keeps unknown fields, as before) is refused (400 `invalidKey`) when its name starts with `$` or contains a dot (`isStorableKey`); the server's fields (`id`, timestamps, `isArchived`, `clientType`, `fullName`, a document's author) are never taken from the body.
- A change the followers of a client file must hear about (a link, a document, a file) calls `notifyFollowers(collections, user._id, { type, clientId, targetId, formId })` once the target is written (every follower but the author; `clientId` an `ObjectId`, as subscriptions store it: a document's `clientId` stored as a string goes through `objectIdOf`). What deletes or archives a target deletes its notifications (`deleteNotificationsOf`); an unsubscription deletes the user's notifications about that client file.
- A download (a file's content, a report) streams its body (`reply.send(stream)`) with `Content-Type`, `Content-Disposition: attachment(name)` (`src/content-disposition.ts`), `Cache-Control: private, no-store` and, when known, `Content-Length`. Every refusal is thrown before the body starts.
- A spreadsheet is `sendWorkbook(reply, { filename, sheetName, columns, rows })` (`reports/workbook.ts`): `rows` a Mongo cursor, never an array; the first row is read before the answer (a failing query → 500), a later failure closes the connection without the end of the body (never a truncated file sent as complete), a client gone closes the cursor. Columns of a template's values come from `clientColumns` / `documentColumns` (`reports/columns.ts`, the old report's: headers in `lang`, rich text as plain text, archived choices present in the values); a worksheet name goes through `sheetName`.
- An upload is multipart (`@fastify/multipart`, registered in its module's scope only, bounded: `fileSize` from `MAX_UPLOAD_MB`, `files: 1`, `fields: 0`, `parts`, `fieldSize`, `headerPairs`): the part is streamed to disk by `saveUploadedFile` (temporary file renamed once complete by `replaceFile`, which retries while Windows reports the target held open, `EPERM` / `EACCES` / `EBUSY`; removed on failure), never buffered; a part refused unread is drained (`part.file.resume()`); past the limit (`truncated`) → 413, nothing kept. The whole request is read before the 413 so that the client receives it (an answer sent while the browser still uploads may reach it as a reset connection).

### Session and rights

- Every `/api` route needs a session: the scope's `onRequest` hook (`sessions.requireSession`) answers 401 `{ message: 'Not authenticated' }` (cookie cleared) otherwise. Only the sign-in and the sign-out declare `config: { anonymous: true }`. A route outside `/api` that needs a session adds the same hook to its own scope, registered by `buildApp` before the static files (`uploadedFileContentRoutes(sessions, …)`: `GET /public/uploaded-files/*`).
- The session is a JWT (HS256, `jose`, `JWT_SECRET`) in the cookie `KT-Auth` (`httpOnly`, `SameSite=Strict`, `Path=/`, `Secure` with `HTTPS_ONLY`; no CSRF token: same origin + `SameSite=Strict`). It holds the account's id, username, names, organism role, roles and blocked files, the sign-in time (`authAt`, ms) and ends `SESSION_HOURS` after the sign-in.
- No database read per request: a token older than `RECHECK_MINUTES` has its account read again; archived, missing, or `passwordChangedOn` after `authAt` → 401; otherwise the cookie is reissued (same `authAt` and end, current roles and blocked files). A password change moves the changing session's `authAt` to the change: the others end at their next recheck. A token over 3.5 KB is logged as a warning. Token fields are read tolerantly (a missing or null name becomes `''`): a legacy account must not get a token every request refuses.
- **Every write of a `passwordHash` also sets `passwordChangedOn`** (`new Date()`), whoever writes it: the user's own change (`/my-account/change-password`), a manager's `PUT /accounts/:id` with a password, an account's creation, any script: `passwordFields(password)` (`auth/passwords.ts`, bcrypt cost 8) gives both. Without it, the account's other sessions survive the change. The session that changed its own password stays (`sessions.keepAfterPasswordChange`).
- In a handler: `currentUser(request)` (`auth/guards.ts`): `id` (hex), `_id` (ObjectId), names, `roles`, `permissions` (derived by `@keeptrack/shared/roles`), `blockedClientIds`. Rights are **permissions**, never role names.
- Permission guard (matrix of `doc/plan/step-2.md`): on a route `{ preValidation: requirePermission('accounts.manage') }`; on a whole module `scope.addHook('preValidation', requirePermission({ read: …, write: … }))` (read = GET / HEAD, write = any other method; a missing side is open to every account). `preValidation`: a refused request answers 403 before its input is validated, as the mock. A contextual rule (a document's author, a non-empty search) calls `assertPermission(user, permission)` / `hasPermission` in the handler. Refusal: 403 `Access denied`.
- Blocked client files (as of the token): `assertNotBlocked(user, clientId)` → 403 `access forbidden` on a resource tied to one; lists filter with `notBlocked(user, field = 'clientId')` (both stored forms of the id; `$and` it when the filter already has that field); batches drop them silently with `withoutBlocked(user, ids)`.
- The sign-in is rate-limited (`@fastify/rate-limit`, `global: false`, 429): `SIGN_IN_RATE_LIMIT` attempts a minute per IP (default 10, successful ones included; 0 = no limit, e.g. for an E2E run that signs in often); a route opts in with `config: { rateLimit }`.
- The client's IP (`request.ip`, the rate limit's key) comes from `TRUST_PROXY`, a **number of trusted proxies** (default 0: the socket's address). With `n`, the socket's address and the `n - 1` rightmost `X-Forwarded-For` entries are proxies, the next entry is the client: what a client writes further left is ignored. Never trust everything (`true`: the leftmost entry is the client's own claim). Passed to Fastify as a trust function (`trustedHops`, `app.ts`): its own number option trusts nothing since 5.12. It assumes only the proxies reach the server; `HTTPS_ONLY` needs `TRUST_PROXY >= 1`.

### Errors

- One body: `{ message, code?, errors? }`, never a `stack`. `code` only for a refusal the frontend translates.
- Throw `badRequest(message, { code, errors })`, `forbidden()`, `notFound()` or `new HttpError(status, …)`. `ValidationError` from `shared/` → 400 with its `errors`; a zod schema failure → 400, `errors` by path (`{ 'tags.0': 'invalid_type' }`), but for the path parameters (ids): a malformed one → 404 `entity not found`, as the mock; a duplicate key (`isDuplicateKey(error)`) → 400 `duplicateKey`; anything else → 500 `Internal server error`, logged with its stack.
- Unknown route under `/api` (and any non-GET outside it): JSON 404 `{ message: 'Not found' }`.
- Logs: `request.log` / `app.log` (pino), one line per request; never `console.*` in `src/`, but for the `console.error` of a startup failure in `main.ts` and `initdb/main.ts` (an invalid config is reported before the logger exists).

### Mongo

- Driver `mongodb` pinned to **6.16.0**: the last version that supports MongoDB 4.0 (production: 4.0.4, standalone); 6.17 requires 4.2. Never upgrade it before production does. No transactions, nothing that needs 4.2+ (update pipelines, `$merge`…).
- The schema is production's (`db/collections.ts`): same collections, fields and BSON types. Add a field, never retype one; a legacy field stays optional in the type.
- **Reading**: `codecs.<collection>.fromDb(doc)`: `_id` → `id`, every ObjectId / Date → string, at any depth (as the old `res.json`); hidden fields (`passwordHash`, `passwordChangedOn`, `fullName`) left out; unknown fields kept.
- **Writing**: `codecs.<collection>.toDb(entity | patch)`: `id` → `_id`, the declared ObjectId / Date fields converted (from a string, or already an `ObjectId` / `Date`: pass `new Date()`, never an ISO string made to be converted back), anything else stored as is. Template values first through `valuesToDb(template.fields, values)` (`date` fields → `Date`). A document built from typed values only (ids from `zObjectId`, `new Date()`) is written as is, typed by its collection (`const blocked: BlockedFileDoc = { … }`). Updates are `$set` of the permitted fields only (`findOneAndUpdate(…, { returnDocument: 'after' })` when the route answers the entity), never a `replaceOne` of a body: a stored field the body leaves out stays.
- A unique index the client can hit (`UserAccount.username`) is checked before the write, and its `MongoServerError` 11000 mapped to the same refusal (a concurrent write).
- `fullName` (`ClientFile`, `UserAccount`) is recomputed by `toDb` from both names: writing one name without the other throws (a stale `fullName` is a programming error). `toDb` never produces a hidden field that is not derived: the caller adds `passwordHash` itself.
- `ClientDocument.clientId`: an ObjectId only for a `MANDATORY` template, as received (string, null, absent) otherwise, as the old server; `codecs.clientDocuments.toDb(entity, template)` takes the template's `clientLink`. A filter on it matches both forms (`$in: idForms([id])`); a join or a notification reads it with `objectIdOf` (null when it is not an id). A document's author (`ownerId`, `authorName`, `authorRole`), `createdOn` and template (`formId`: a `PUT` naming another one → 400 `frozen`) are set on creation, never written again.
- Name searches and sorts with `FR_COLLATION` (`fr`, strength 2: case ignored, accents not).
- No transaction (standalone): a write spanning several collections is **ordered and idempotent**, the owning document last, so running it again completes an interrupted one; errors are thrown, never swallowed. The deletion of uploaded files: contents (`removeUploadedFiles`), their notifications, then the metadata. The deletion of client files is `deleteClientFiles` (`clients/cascade.ts`): contents on disk (`removeUploadedFiles`, `ENOENT` ignored), file metadata, documents (`clientId` in both forms, `idForms`), notifications (the files' and their links'), links, blocked files, subscriptions, then the client files. Anything tied to a client file that a later step adds (a new collection) joins it before the client files.
- A file's content is at `uploadedFilePath(UPLOAD_ROOT, uri)`: the `uri`'s `/public/` replaced by `UPLOAD_ROOT`, refused (`null`) unless it starts with `/public/uploaded-files/` and resolves inside `UPLOAD_ROOT/uploaded-files` (`UPLOAD_ROOT` is the whole old `public`; legacy `uri`s took their extension from the typed name); never `path.join(root, uri)` on a stored `uri`. A new file's `uri` comes from `fileUri(id, name)` (the old layout, an extension of letters and digits only); `uri`, client file, author and `createdOn` are frozen (`PUT` sets `name` and `documentDate` only). `UploadedFile.mimeType` (added): the type the upload declared, served with the content; absent (older files, unknown type), the `uri`'s extension decides (`mime`).

### initdb

- Creates or upgrades a database: `pnpm initdb` (sources, `MONGO_URL` / `MONGO_DB` from the environment or `server/.env`), `node --env-file=.env server/dist/initdb.js` in production. Needs no other variable. `pnpm dev:server` runs it before the server.
- The old mechanism: `DbRevision` (`_id` = revision number, `appliedOn` ISO string, `description`); the current revision is the highest `_id` (0 when empty), read once; each revision above it is applied in order, then recorded. Production (11) is left untouched.
- A revision is history: never edit one that has run in production. A new index or data change is a new revision (`revisions/revision12.ts`, appended to `REVISIONS`), safe on a new database (revision 1 data) and on production's, writing the stored types of `db/collections.ts`.

### Deployment and production counts

- Procedure: [`doc/deploiement.md`](../deploiement.md). `pnpm release` builds both packages and writes `release/server` (`pnpm deploy` of this package, injected, hoisted: `dist/` and `.env.example` and `scripts/prod-counts.js` (`files`), production `node_modules/` flat, no symlink) and `release/web` (the front). It ends with a `pnpm install`: `pnpm deploy --prod` leaves the workspace recorded as a production install, and the next `pnpm` command would try to fix it by removing the dev dependencies. Production runs `node --env-file=.env dist/main.js` from `release/server` (`npm start`); `pnpm start` at the root runs the built server with `server/.env`.
- A runtime dependency goes in `dependencies` (it ships in `release/server/node_modules`), pure JS only: the artifacts are built on any OS.
- What production may hold that the code cannot handle (a legacy type, a missing field) is measured first: a line added to `scripts/prod-counts.js` and its test, run on production by the user, never production data copied here.
- `scripts/prod-counts.js` runs in the legacy `mongo` 4.x shell: **ES5** (`var`, `function`, no trailing comma in a call: `.prettierrc.cjs` override), `count` and `aggregate().toArray()` only, nothing that writes (`$out`), nothing newer than MongoDB 4.0.0 (`$not` with a `$regex` string needs 4.0.7: subtract two counts instead). It **prints numbers and technical ids only** (revisions, collection names, enum values): never a name, a field value, nor the id of a client file, a document or an account. Its test runs it on a fictitious database through a synchronous stand-in for the shell's `db` (the driver in a worker thread, `Atomics.wait`) and checks every line.

### Tests

- Vitest, `*.test.ts` next to the code. One `mongod` **4.0.28** per run (`globalSetup`, `mongodb-memory-server-core`, binary cached in `~/.cache/mongodb-binaries`); each test file gets its own database, dropped afterwards.
- Routes: `setupTestApp({ signInRateLimit: 0 })`, insert `testAccounts()` (the seed's profiles: `admin`, `intervenant`, `saisie`, `coordo`), then `const admin = await signIn(app(), 'admin')` and `admin({ method, url, payload })`; per route: the contract, the rights (403 for each profile without the permission), the refusals, the stored BSON types (read back from the collection). Client files: `testClientForm()` (the system id, the controls a client file stores) and `testClient(firstName, lastName, fields)`; documents: `testMeetingForm()` (`MANDATORY`), `testRegistrationForm()` (`NO_LINK`), `testNoteForm()` (the evolution note's id), `testDocument(form, ownerId, clientId, fields)`. Files on disk: a `mkdtempSync` folder passed as `uploadRoot`, removed in `afterAll`; `testFile(clientId, ownerId, name, fields)`, an upload's body with `multipart(content, filename, type)` (`inject({ method: 'PUT', url, ...multipart(…) })`). What `inject` cannot show (a streamed upload, a 413 as the client receives it): `await app().listen({ host: '127.0.0.1', port: 0 })` in the test file, `fetch` with the cookie of `sessionToken(app(), username)`; `setupTestApp` closes it. An interrupted write: `vi.spyOn(app().collections.<c>, '<method>').mockRejectedValueOnce(…)`, then run it again. Mongo alone: `setupTestDb()`. Pure rules: plain unit tests.
- Fictitious data only (the seed's, `src/testing/seed/`, faker with a fixed seed): never production records. The seed is dev and test code: neither `src/main.ts` nor `src/initdb/main.ts` imports it, so it stays out of `dist/` and `release/`.

## Example

```ts
app.get('/client-files/:id', { schema: { params: z.object({ id: zObjectId }) } }, async (request) => {
  const doc = await app.collections.clientFiles.findOne({ _id: request.params.id })
  if (!doc) throw notFound()
  return codecs.clientFiles.fromDb(doc)
})
```

## Avoid

- `new ObjectId(request.body.x)` in a handler: use the route schema (`zObjectId`) or the codec.
- `collection.replaceOne(filter, body)`, `insertOne(request.body)`: the body decides the stored types and fields.
- `res.status(500).send({ message: error.message, stack })`, or catching an error to log and swallow it.
- A `count()` / `find()` on names without `FR_COLLATION`.
- `user.roles.includes('usersManager')`: check a permission (`requirePermission`, `hasPermission`).
- Reading the account or its blocked files in a handler to check rights: the token holds them (rechecked every `RECHECK_MINUTES`).

## Source

KeepTrack-specific (steps 12.2 to 12.11). Decisions: `doc/plan/step-12.md`.
