import type { PurgeCandidate } from '@src/types/client'
import { describe, expect, it } from 'vitest'
import { sortPurgeCandidates } from './purge-candidates'

const candidate = (firstName: string, lastName: string) => ({ firstName, lastName }) as PurgeCandidate

describe('sortPurgeCandidates', () => {
  it('sorts by first name, then last name, ignoring case and accents', () => {
    const candidates = [
      candidate('Émile', 'Roy'),
      candidate('anne', 'Tremblay'),
      candidate('Anne', 'Gagnon'),
      candidate('Denis', 'Côté'),
    ]
    expect(sortPurgeCandidates(candidates).map((c) => `${c.firstName} ${c.lastName}`)).toEqual([
      'Anne Gagnon',
      'anne Tremblay',
      'Denis Côté',
      'Émile Roy',
    ])
  })
})
