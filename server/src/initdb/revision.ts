import type { Db } from 'mongodb'

/** One line of initdb's output. */
export type Log = (line: string) => void

/**
 * One step of the chain: applied once, to a database whose revision (the highest `DbRevision._id`) is below `number`,
 * then recorded in `DbRevision`. A revision is history: it writes what the old script wrote, with the same types.
 */
export interface Revision {
  number: number
  /** Recorded in `DbRevision`: the old script's text, as is. */
  description: string
  apply: (db: Db, log: Log) => Promise<void>
}
