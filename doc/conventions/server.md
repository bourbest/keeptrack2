# Server

**When to read:** writing or changing code in `server/`: a route, a Mongo read or write, an error, a setting, a test.

## Rules

### Layout

| Path                        | Holds                                                                                                 |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/main.ts`               | Reads the config, builds the app, listens, closes on `SIGINT` / `SIGTERM`. Nothing else               |
| `src/app.ts`                | `buildApp(config)`: Fastify, zod type provider, error handler, helmet, cookie, Mongo, static, routes  |
| `src/config.ts`             | The environment variables (zod), `loadConfig(env)`; in `src/`, only `main.ts` reads `process.env`     |
| `src/errors.ts`             | `HttpError` and its helpers, the error handler, the JSON 404                                          |
| `src/static.ts`             | `STATIC_DIR` and the SPA fallback                                                                     |
| `src/db/`                   | `collections.ts` (stored types, `collectionsOf`), `convert.ts`, `codecs.ts`, `mongo.ts`               |
| `src/<domain>/` (from 12.4) | One module per domain: routes, Mongo access, rules                                                    |
| `src/testing/`              | Test infrastructure (`mongod` 4.0, `setupTestApp`, `setupTestDb`), also used by the dev script        |
| `src/initdb/`               | `initdb.ts` (`runInitDb(db, log)`, the chain), `revisions/` (one file each), `data/`, `main.ts` (CLI) |
| `scripts/dev.ts`            | `pnpm dev:server`: local `mongod` with persistent data, initdb, then the server in watch mode         |

- Routes are registered by `buildApp` under `API_PREFIX` (`/api`); a handler gets what it needs from `app` (`app.collections`, config passed to the module), not from module-level singletons.
- No `use` prefix on server functions: the frontend's React lint rules see the whole workspace.
- `@keeptrack/shared` is bundled into `dist/main.js` and `dist/initdb.js` (`tsdown.config.ts`, `deps.alwaysBundle`); every other dependency stays external.

### Routes

- `async` handlers that return the body or throw; `reply` only for a status (`reply.status(204)`), headers or a stream.
- Every input through a zod schema on the route (`schema: { params, querystring, body }`): the type provider types `request.*`. Ids with `zObjectId` (an `ObjectId` reaches the handler).
- The contract is the mock's (`src/api/mock/handlers/`): same paths, verbs, bodies, statuses and messages.

### Errors

- One body: `{ message, code?, errors? }`, never a `stack`. `code` only for a refusal the frontend translates.
- Throw `badRequest(message, { code, errors })`, `forbidden()`, `notFound()` or `new HttpError(status, …)`. `ValidationError` from `shared/` → 400 with its `errors`; a zod schema failure → 400, `errors` by path (`{ 'tags.0': 'invalid_type' }`); a duplicate key → 400 `duplicateKey`; anything else → 500 `Internal server error`, logged with its stack.
- Unknown route under `/api` (and any non-GET outside it): JSON 404 `{ message: 'Not found' }`.
- Logs: `request.log` / `app.log` (pino), one line per request; never `console.*` in `src/`, but for the `console.error` of a startup failure in `main.ts` and `initdb/main.ts` (an invalid config is reported before the logger exists).

### Mongo

- Driver `mongodb` pinned to **6.16.0**: the last version that supports MongoDB 4.0 (production: 4.0.4, standalone); 6.17 requires 4.2. Never upgrade it before production does. No transactions, nothing that needs 4.2+ (update pipelines, `$merge`…).
- The schema is production's (`db/collections.ts`): same collections, fields and BSON types. Add a field, never retype one; a legacy field stays optional in the type.
- **Reading**: `codecs.<collection>.fromDb(doc)`: `_id` → `id`, every ObjectId / Date → string, at any depth (as the old `res.json`); hidden fields (`passwordHash`, `fullName`) left out; unknown fields kept.
- **Writing**: `codecs.<collection>.toDb(entity | patch)`: `id` → `_id`, the declared ObjectId / Date fields converted, anything else stored as is. Template values first through `valuesToDb(template.fields, values)` (`date` fields → `Date`). Updates are `$set` of the permitted fields only, never a `replaceOne` of a body.
- `fullName` (`ClientFile`, `UserAccount`) is recomputed by `toDb` from both names: writing one name without the other throws (a stale `fullName` is a programming error). `toDb` never produces a hidden field that is not derived: the caller adds `passwordHash` itself.
- `ClientDocument.clientId`: an ObjectId only for a `MANDATORY` template, as received (string, null, absent) otherwise, as the old server; `codecs.clientDocuments.toDb(entity, template)` takes the template's `clientLink`. A filter on it matches both forms (`$in: [objectId, hexString]`).
- Name searches and sorts with `FR_COLLATION` (`fr`, strength 2: case ignored, accents not).

### initdb

- Creates or upgrades a database: `pnpm initdb` (sources, `MONGO_URL` / `MONGO_DB` from the environment or `server/.env`), `node --env-file=.env server/dist/initdb.js` in production. Needs no other variable. `pnpm dev:server` runs it before the server.
- The old mechanism: `DbRevision` (`_id` = revision number, `appliedOn` ISO string, `description`); the current revision is the highest `_id` (0 when empty), read once; each revision above it is applied in order, then recorded. Production (11) is left untouched.
- A revision is history: never edit one that has run in production. A new index or data change is a new revision (`revisions/revision12.ts`, appended to `REVISIONS`), safe on a new database (revision 1 data) and on production's, writing the stored types of `db/collections.ts`.

### Tests

- Vitest, `*.test.ts` next to the code. One `mongod` **4.0.28** per run (`globalSetup`, `mongodb-memory-server-core`, binary cached in `~/.cache/mongodb-binaries`); each test file gets its own database, dropped afterwards.
- Routes: `setupTestApp(overrides)` then `app().inject(…)`; Mongo alone: `setupTestDb()`. Pure rules: plain unit tests.
- Fictitious data only (the mock's seed): never production records.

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

## Source

KeepTrack-specific (steps 12.2, 12.3). Decisions: `doc/plan/step-12.md`.
