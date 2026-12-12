import type { Db } from 'mongodb'
import { collectionsOf } from '../db/collections'
import type { Log, Revision } from './revision'
import { createdb } from './revisions/createdb'
import { revision10 } from './revisions/revision10'
import { revision11 } from './revisions/revision11'
import { revision12 } from './revisions/revision12'
import { revision13 } from './revisions/revision13'
import { revision2 } from './revisions/revision2'
import { revision3 } from './revisions/revision3'
import { revision4 } from './revisions/revision4'
import { revision5 } from './revisions/revision5'
import { revision6 } from './revisions/revision6'
import { revision7 } from './revisions/revision7'
import { revision8 } from './revisions/revision8'
import { revision9 } from './revisions/revision9'

// The old `tools/initdb.js`, whole chain: before, revisions 2 to 9 were commented out, so a new database lacked the
// client type, the organism roles of revision 8 and the indexes of revisions 3, 4 and 9. A new index or data change
// goes in a revision 14.

export const REVISIONS: Revision[] = [
  createdb,
  revision2,
  revision3,
  revision4,
  revision5,
  revision6,
  revision7,
  revision8,
  revision9,
  revision10,
  revision11,
  revision12,
  revision13,
]

/** The highest recorded revision, 0 for a new database. */
const currentRevision = async (db: Db) => {
  const [latest] = await collectionsOf(db).dbRevisions.find({}).sort({ _id: -1 }).limit(1).toArray()
  return latest?._id ?? 0
}

/**
 * Brings `db` up to the last revision: each revision above the current one (read once, at the start) is applied in
 * order, then recorded in `DbRevision`. Production (revision 11) receives revisions 12 and 13. Returns the applied revisions.
 */
export const runInitDb = async (db: Db, log: Log = () => {}) => {
  const revision = await currentRevision(db)
  log(`current revision: ${revision}`)
  const applied: number[] = []
  for (const { number, description, apply } of REVISIONS) {
    if (revision >= number) continue
    log(`************* Apply revision ${number}: ${description} *****************`)
    await apply(db, log)
    await collectionsOf(db).dbRevisions.insertOne({ _id: number, appliedOn: new Date().toISOString(), description })
    log(`------------ Revision ${number} completed ---------------`)
    applied.push(number)
  }
  if (!applied.length) log('database up to date')
  return applied
}
