import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createContext, runInContext } from 'node:vm'
import { MessageChannel, receiveMessageOnPort, Worker } from 'node:worker_threads'
import { ObjectId } from 'mongodb'
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest'
import { runInitDb } from '../src/initdb/initdb'
import { setupTestDb } from '../src/testing/test-app'

// prod-counts.js runs in the legacy `mongo` shell, which is synchronous and not installed here: it runs in a vm
// context stripped of the post-ES5 built-ins, whose `db` is a synchronous stand-in for the shell's (the calls it makes:
// `count`, `aggregate().toArray()`, `getCollectionNames`, `getName`, `version`), answered by the Node driver in a worker
// thread. Everything the script receives is parsed inside the context: no object of this realm reaches it.

const script = readFileSync(new URL('prod-counts.js', import.meta.url), 'utf8')

const WORKER = `
const { workerData } = require('node:worker_threads')
const { MongoClient } = require(workerData.driver)
const { port, signal, uri, dbName } = workerData
const client = new MongoClient(uri)
const db = client.db(dbName)
const run = async ({ op, collection, arg }) => {
  if (op === 'names') return (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name)
  if (op === 'version') return (await db.command({ buildInfo: 1 })).version
  if (op === 'count') return db.collection(collection).countDocuments(arg ?? {})
  if (op === 'aggregate') return db.collection(collection).aggregate(arg).toArray()
  await client.close()
  return null
}
port.on('message', async (request) => {
  let reply
  try {
    reply = { value: await run(request) }
  } catch (error) {
    reply = { error: String(error) }
  }
  port.postMessage(reply)
  Atomics.store(signal, 0, 1)
  Atomics.notify(signal, 0)
  if (request.op === 'close') port.close()
})
`

// Run in the context before the script: what ES5 does not have is gone.
const ES5_ONLY = `
(function (global) {
  var removed = {
    Object: ['assign', 'entries', 'values', 'fromEntries', 'is', 'setPrototypeOf', 'getOwnPropertySymbols',
      'getOwnPropertyDescriptors', 'groupBy', 'hasOwn'],
    Array: ['from', 'of'],
    'Array.prototype': ['includes', 'find', 'findIndex', 'findLast', 'findLastIndex', 'fill', 'copyWithin', 'entries',
      'keys', 'values', 'flat', 'flatMap', 'at', 'toSorted', 'toReversed', 'toSpliced', 'with'],
    'String.prototype': ['includes', 'startsWith', 'endsWith', 'padStart', 'padEnd', 'repeat', 'trimStart', 'trimEnd',
      'codePointAt', 'normalize', 'at', 'replaceAll', 'matchAll'],
    String: ['fromCodePoint', 'raw'],
    Number: ['isInteger', 'isFinite', 'isNaN', 'isSafeInteger', 'parseFloat', 'parseInt', 'EPSILON'],
    Math: ['trunc', 'sign', 'cbrt', 'log10', 'log2', 'log1p', 'expm1', 'hypot', 'fround', 'imul', 'clz32'],
  }
  for (var path in removed) {
    var target = path.split('.').reduce(function (object, key) { return object[key] }, global)
    removed[path].forEach(function (name) { delete target[name] })
  }
  ['Map', 'Set', 'WeakMap', 'WeakSet', 'WeakRef', 'Promise', 'Proxy', 'Reflect', 'Symbol', 'globalThis']
    .forEach(function (name) { delete global[name] })
})(this)
`

// The shell's `db`, in the context: requests and answers cross as JSON.
const SHELL_DB = `
var db = (function (host, dbName) {
  function call(op, collection, arg) {
    return JSON.parse(host(JSON.stringify({ op: op, collection: collection, arg: arg })))
  }
  return {
    getName: function () { return dbName },
    version: function () { return call('version') },
    getCollectionNames: function () { return call('names') },
    getCollection: function (collection) {
      return {
        count: function (filter) { return call('count', collection, filter) },
        aggregate: function (pipeline) {
          return { toArray: function () { return call('aggregate', collection, pipeline) } }
        },
      }
    },
  }
})(host, dbName)
`

interface Request {
  op: 'names' | 'version' | 'count' | 'aggregate' | 'close'
  collection?: string
  arg?: unknown
}

/** A synchronous driver over `dbName`, its requests and answers in JSON; `close()` ends its worker. */
const shellHost = (dbName: string) => {
  const signal = new Int32Array(new SharedArrayBuffer(4))
  const { port1, port2 } = new MessageChannel()
  const worker = new Worker(WORKER, {
    eval: true,
    workerData: {
      port: port2,
      signal,
      uri: inject('mongoUri'),
      dbName,
      driver: createRequire(import.meta.url).resolve('mongodb'),
    },
    transferList: [port2],
  })
  const call = (request: Request): unknown => {
    Atomics.store(signal, 0, 0)
    port1.postMessage(request)
    if (Atomics.wait(signal, 0, 0, 30_000) === 'timed-out') throw new Error(`${request.op}: no answer`)
    const reply = receiveMessageOnPort(port1)?.message as { value?: unknown; error?: string }
    if (reply.error) throw new Error(reply.error)
    return reply.value
  }
  const host = (json: string) => JSON.stringify(call(JSON.parse(json) as Request))
  const close = async () => {
    call({ op: 'close' })
    await worker.terminate()
  }
  return { host, close }
}

/** The script's output, one entry per printed line. */
const runScript = (host: (json: string) => string, dbName: string, code = script) => {
  const lines: string[] = []
  const context = createContext({ host, dbName, print: (...values: unknown[]) => lines.push(values.join(' ')) })
  runInContext(ES5_ONLY, context)
  runInContext(SHELL_DB, context)
  runInContext(code, context)
  return lines
}

const { db } = setupTestDb()

// Fictitious data: one document per case the script counts.
const day = new Date('2026-01-15T12:00:00Z')
const stamps = { createdOn: day, modifiedOn: day }
const client1 = new ObjectId()
const client2 = new ObjectId()
const missingClient = new ObjectId()
const mandatory = new ObjectId()
const noLink = new ObjectId()
const owner = new ObjectId()
const author = { ownerId: owner, authorName: 'Auteur Fictif', authorRole: null }
const node = (id: string) => ({ id, controlType: 'text-input', parentId: 'g1', order: 0 })

/** Without its `undefined` fields (the driver would store null): a missing field. */
const defined = (fields: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined))

const document = (formId: ObjectId | string, fields: Record<string, unknown>) =>
  defined({
    formId,
    status: 'COMPLETE',
    documentDate: day,
    values: { a: 'Valeur fictive' },
    isArchived: false,
    ...author,
    ...stamps,
    ...fields,
  })

const file = (fields: Record<string, unknown>) =>
  defined({
    clientId: client1,
    name: 'fictif.pdf',
    documentDate: day,
    isArchived: false,
    ...author,
    ...stamps,
    ...fields,
  })

let shell: ReturnType<typeof shellHost>

beforeAll(async () => {
  await runInitDb(db, () => undefined)
  await db.collection('ClientFile').insertMany([
    { _id: client1, firstName: 'Prénom', lastName: 'Fictif', fullName: 'Prénom Fictif', isArchived: false, ...stamps },
    { _id: client2, firstName: 'Autre', lastName: 'Fictif', fullName: 'Autre Fictif', modifiedOn: '2020-01-01' },
  ])
  const template = { isArchived: false, documentDate: 'SET_BY_USER', documentStatus: 'NO_DRAFT', ...stamps }
  await db.collection('FormTemplate').insertMany([
    { _id: mandatory, name: 'Rencontre fictive', clientLink: 'MANDATORY', fields: [node('a'), node('b')], ...template },
    { _id: noLink, name: 'Inscription fictive', clientLink: 'NO_LINK', fields: [node('a')], ...template },
    { name: 'Doublon fictif', clientLink: 'NO_LINK', fields: [node('a'), node('a')], ...template },
  ])
  await db
    .collection('ClientDocument')
    .insertMany([
      document(mandatory, { clientId: client1 }),
      document(noLink, { clientId: client1.toHexString() }),
      document(noLink, { clientId: client2.toHexString().toUpperCase() }),
      document(noLink, { clientId: 'pas-un-id' }),
      document(noLink, { clientId: 'PAS-UN-ID' }),
      document(noLink, { clientId: missingClient.toHexString() }),
      document(noLink, { clientId: null }),
      document(noLink, { documentDate: undefined, values: { a: 1, supprime: 'Valeur fictive' } }),
      document(new ObjectId(), { clientId: client1.toHexString(), createdOn: null }),
      document(mandatory.toHexString(), { clientId: 42 }),
    ])
  await db
    .collection('UploadedFile')
    .insertMany([
      file({ uri: '/public/uploaded-files/abc/def/fictif.pdf', mimeType: 'application/pdf' }),
      file({ uri: '/public/autre/fictif.pdf' }),
      file({ uri: '/public/uploaded-files/../index.html', documentDate: '2026-01-15' }),
      file({}),
    ])
  await db.collection('BlockedFile').insertMany([
    { userId: owner, clientId: client1, ...stamps },
    { userId: owner, clientId: missingClient, ...stamps },
  ])
  await db.collection('Notification').insertOne({ type: 'CLIENT_LINK_CREATED', createdOn: day.toISOString() })
  shell = shellHost(db.databaseName)
})

afterAll(async () => {
  await shell.close()
})

describe('prod-counts.js', () => {
  it('stays ES5 (the legacy mongo shell)', () => {
    const code = script.replaceAll(/\/\*[\s\S]*?\*\//g, '').replaceAll(/\/\/.*$/gm, '')
    expect(code).not.toMatch(/=>|\b(let|const|class)\b|`|\.\.\.|,\s*\)/)
    // The context has no post-ES5 built-in: a script that uses one fails.
    for (const later of ['[1].includes(1)', "'ab'.startsWith('a')", 'Object.entries({})', 'new Map()']) {
      expect(() => runScript(shell.host, db.databaseName, later)).toThrow(/is not a function|is not defined/)
    }
  })

  it('prints the counts of each case', () => {
    expect(runScript(shell.host, db.databaseName)).toEqual([
      `KeepTrack counts, MongoDB 4.0.28, database ${db.databaseName}`,
      'DbRevision._id: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13',
      'count BlockedFile: 2',
      'count ClientDocument: 10',
      'count ClientFeedSubscription: 0',
      'count ClientFile: 2',
      'count ClientFileLink: 0',
      'count DbRevision: 13',
      'count FormTemplate: 5',
      'count ListOption: 13',
      'count Notification: 1',
      'count UploadedFile: 4',
      'count UserAccount: 1',
      'ClientDocument.clientId: objectId 1, string 6, null 1, missing 1, other 1',
      'ClientDocument.clientId string not 24 hex: 2',
      // The upper-case hex id only, not `PAS-UN-ID`.
      'ClientDocument.clientId 24 hex with uppercase: 1',
      'ClientDocument.clientId string by template clientLink: (no template) 1, NO_LINK 5',
      'ClientDocument.clientId string of an existing client file: 3',
      'ClientDocument.formId: objectId 9, other 1',
      'ClientFile.createdOn: date 1, missing 1, null 0, string 0, other 0',
      'ClientFile.modifiedOn: date 1, missing 0, null 0, string 1, other 0',
      'UserAccount.createdOn: date 1, missing 0, null 0, string 0, other 0',
      'UserAccount.modifiedOn: date 1, missing 0, null 0, string 0, other 0',
      'FormShortcut.createdOn: date 0, missing 0, null 0, string 0, other 0',
      'FormShortcut.modifiedOn: date 0, missing 0, null 0, string 0, other 0',
      'ClientDocument.createdOn: date 9, missing 0, null 1, string 0, other 0',
      'ClientDocument.modifiedOn: date 10, missing 0, null 0, string 0, other 0',
      'ClientDocument.documentDate: date 9, missing 1, null 0, string 0, other 0',
      'UploadedFile.createdOn: date 4, missing 0, null 0, string 0, other 0',
      'UploadedFile.modifiedOn: date 4, missing 0, null 0, string 0, other 0',
      'UploadedFile.documentDate: date 3, missing 0, null 0, string 1, other 0',
      'ClientLink.createdOn: date 0, missing 0, null 0, string 0, other 0',
      'Notification.createdOn: date 0, missing 0, null 0, string 1, other 0',
      'ClientFeedSubscription.createdOn: date 0, missing 0, null 0, string 0, other 0',
      'ClientFeedSubscription.fromDate: date 0, missing 0, null 0, string 0, other 0',
      'UserAccount without passwordChangedOn: 1',
      'UploadedFile.uri not a string: 1',
      'UploadedFile.uri outside /public/uploaded-files/: 1',
      'UploadedFile.uri with .. or \\: 1',
      'UploadedFile without mimeType: 3',
      'FormTemplate with duplicate node ids: 1',
      'ClientDocument with values of a node not in its template: 1',
      'BlockedFile of a missing client file: 1',
    ])
  })

  it('prints no stored value nor id of a record', () => {
    const output = runScript(shell.host, db.databaseName).join('\n')

    expect(output).not.toMatch(/[0-9a-f]{24}/i)
    expect(output).not.toMatch(/fictif|fictive|pas-un-id|admin|autre|supprime/i)
  })
})
