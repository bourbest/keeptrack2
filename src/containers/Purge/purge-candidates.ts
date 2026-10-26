import type { PurgeCandidate } from '@src/types/client'

const compare = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' })

/** First name, then last name, like the other client lists (the old server returned them unsorted). */
export const sortPurgeCandidates = (candidates: readonly PurgeCandidate[]) =>
  candidates.toSorted((a, b) => compare(a.firstName, b.firstName) || compare(a.lastName, b.lastName))
