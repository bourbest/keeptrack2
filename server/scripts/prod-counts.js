/* global db, print */
// KeepTrack: counts of the production database, before and after a deployment (doc/deploiement.md).
//   mongo "mongodb://<host>:27017/<database>" prod-counts.js
// Legacy `mongo` shell (4.x, ES5). Read-only: `count` and `aggregate` without `$out`.
// Prints numbers and technical ids only (DbRevision revisions, collection names, template `clientLink` values): never a
// name, a field value, nor the id of a client file, a document or an account.

// The date fields the frontend converts without a fallback (`toDate`, `dateOnlyFromIso` in src/api/*-api.ts), per
// collection; FormTemplate's are read with `toNullableDate`, BlockedFile's are not read.
var DATES = {
  ClientFile: ['createdOn', 'modifiedOn'],
  UserAccount: ['createdOn', 'modifiedOn'],
  FormShortcut: ['createdOn', 'modifiedOn'],
  ClientDocument: ['createdOn', 'modifiedOn', 'documentDate'],
  UploadedFile: ['createdOn', 'modifiedOn', 'documentDate'],
  ClientLink: ['createdOn'],
  Notification: ['createdOn'],
  ClientFeedSubscription: ['createdOn', 'fromDate'],
}

var CLIENT_LINKS = ['MANDATORY', 'NO_LINK']
var FILES_PREFIX = '^/public/uploaded-files/'

function line(label, value) {
  print(label + ': ' + value)
}

function count(collection, filter) {
  return db.getCollection(collection).count(filter)
}

function aggregate(collection, pipeline) {
  return db.getCollection(collection).aggregate(pipeline).toArray()
}

function single(collection, pipeline) {
  var rows = aggregate(collection, pipeline.concat([{ $count: 'n' }]))
  return rows.length ? rows[0].n : 0
}

/** `date`, `missing`, `null`, `string`, `other` counts of a field. */
function types(collection, field) {
  function where(condition) {
    var filter = {}
    filter[field] = condition
    return count(collection, filter)
  }
  var total = count(collection, {})
  var date = where({ $type: 'date' })
  var missing = where({ $exists: false })
  var none = where({ $type: 'null' })
  var text = where({ $type: 'string' })
  return { date: date, missing: missing, null: none, string: text, other: total - date - missing - none - text }
}

function typesLine(label, counts) {
  var parts = []
  for (var key in counts) parts.push(key + ' ' + counts[key])
  line(label, parts.join(', '))
}

print('KeepTrack counts, MongoDB ' + db.version() + ', database ' + db.getName())

// initdb: the revisions applied (the current one is the highest).
var revisions = aggregate('DbRevision', [{ $sort: { _id: 1 } }, { $project: { _id: 1 } }])
line(
  'DbRevision._id',
  revisions
    .map(function (revision) {
      return revision._id
    })
    .join(', ')
)

// Documents per collection.
var names = db.getCollectionNames().filter(function (name) {
  return name.indexOf('system.') !== 0
})
names.sort()
names.forEach(function (name) {
  line('count ' + name, count(name, {}))
})

// ClientDocument.clientId: an ObjectId for a MANDATORY template, stored as received otherwise (step-12.md [12.2]).
typesLine('ClientDocument.clientId', {
  objectId: count('ClientDocument', { clientId: { $type: 'objectId' } }),
  string: count('ClientDocument', { clientId: { $type: 'string' } }),
  null: count('ClientDocument', { clientId: { $type: 'null' } }),
  missing: count('ClientDocument', { clientId: { $exists: false } }),
  other: count('ClientDocument', {
    clientId: { $exists: true, $not: { $type: ['objectId', 'string', 'null'] } },
  }),
})
var stringIds = count('ClientDocument', { clientId: { $type: 'string' } })
var hexIds = count('ClientDocument', { clientId: { $regex: '^[0-9a-fA-F]{24}$' } })
line('ClientDocument.clientId string not 24 hex', stringIds - hexIds)
line(
  'ClientDocument.clientId 24 hex with uppercase',
  count('ClientDocument', { $and: [{ clientId: { $regex: '^[0-9a-fA-F]{24}$' } }, { clientId: { $regex: '[A-F]' } }] })
)
// Per template clientLink: anything else than MANDATORY is the expected case.
var byLink = {}
aggregate('ClientDocument', [
  { $match: { clientId: { $type: 'string' } } },
  { $lookup: { from: 'FormTemplate', localField: 'formId', foreignField: '_id', as: 'template' } },
  { $group: { _id: { $arrayElemAt: ['$template.clientLink', 0] }, n: { $sum: 1 } } },
  { $sort: { _id: 1 } },
]).forEach(function (row) {
  var key = row._id === undefined || row._id === null ? '(no template)' : row._id
  if (typeof key === 'string' && key !== '(no template)' && CLIENT_LINKS.indexOf(key) === -1) key = '(other)'
  byLink[key] = (byLink[key] || 0) + row.n
})
typesLine('ClientDocument.clientId string by template clientLink', byLink)
// Those whose string designates an existing client file: their followers are now notified (step-12.md [12.7]).
line(
  'ClientDocument.clientId string of an existing client file',
  single('ClientDocument', [
    { $match: { clientId: { $type: 'string' } } },
    {
      $project: {
        client: { $convert: { input: '$clientId', to: 'objectId', onError: null, onNull: null } },
      },
    },
    { $lookup: { from: 'ClientFile', localField: 'client', foreignField: '_id', as: 'clients' } },
    { $match: { 'clients.0': { $exists: true } } },
  ])
)
typesLine('ClientDocument.formId', {
  objectId: count('ClientDocument', { formId: { $type: 'objectId' } }),
  other: count('ClientDocument', { formId: { $not: { $type: 'objectId' } } }),
})

// Dates: what the frontend converts without a fallback (step-12.md [12.5]).
for (var collection in DATES) {
  DATES[collection].forEach(function (field) {
    typesLine(collection + '.' + field, types(collection, field))
  })
}
line('UserAccount without passwordChangedOn', count('UserAccount', { passwordChangedOn: { $exists: false } }))

// Uploaded files: contents resolved under UPLOAD_ROOT/uploaded-files only (step-12.md [12.6], [12.8]).
var uris = count('UploadedFile', { uri: { $type: 'string' } })
line('UploadedFile.uri not a string', count('UploadedFile', {}) - uris)
line(
  'UploadedFile.uri outside /public/uploaded-files/',
  uris - count('UploadedFile', { uri: { $regex: FILES_PREFIX } })
)
line('UploadedFile.uri with .. or \\', count('UploadedFile', { uri: { $regex: '\\.\\.|\\\\' } }))
line('UploadedFile without mimeType', count('UploadedFile', { mimeType: { $exists: false } }))

// Templates (backend.md [8]): duplicate node ids, document values of a node the template no longer has.
line(
  'FormTemplate with duplicate node ids',
  single('FormTemplate', [
    { $unwind: '$fields' },
    { $group: { _id: { template: '$_id', node: '$fields.id' }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
    { $group: { _id: '$_id.template' } },
  ])
)
line(
  'ClientDocument with values of a node not in its template',
  single('ClientDocument', [
    { $lookup: { from: 'FormTemplate', localField: 'formId', foreignField: '_id', as: 'template' } },
    { $match: { 'template.0': { $exists: true } } },
    {
      $project: {
        keys: {
          $map: {
            input: {
              $objectToArray: { $cond: [{ $eq: [{ $type: '$values' }, 'object'] }, '$values', {}] },
            },
            in: '$$this.k',
          },
        },
        nodes: { $ifNull: [{ $arrayElemAt: ['$template.fields.id', 0] }, []] },
      },
    },
    { $match: { $expr: { $gt: [{ $size: { $setDifference: ['$keys', '$nodes'] } }, 0] } } },
  ])
)

// Orphans the frontend tolerates (backend.md [7], [10]).
line(
  'BlockedFile of a missing client file',
  single('BlockedFile', [
    { $lookup: { from: 'ClientFile', localField: 'clientId', foreignField: '_id', as: 'clients' } },
    { $match: { 'clients.0': { $exists: false } } },
  ])
)
