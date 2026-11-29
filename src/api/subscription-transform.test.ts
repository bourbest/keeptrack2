import { describe, expect, it } from 'vitest'
import { toSubscription } from './subscription-transform'

describe('subscription conversion', () => {
  it('converts a subscription', () => {
    expect(
      toSubscription({
        id: 's1',
        clientId: 'c1',
        userId: 'u1',
        fromDate: '2024-03-01T10:00:00.000Z',
        createdOn: '2024-03-02T11:00:00.000Z',
      }),
    ).toEqual({
      id: 's1',
      clientId: 'c1',
      userId: 'u1',
      fromDate: new Date('2024-03-01T10:00:00.000Z'),
      createdOn: new Date('2024-03-02T11:00:00.000Z'),
    })
  })
})
