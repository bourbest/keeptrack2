import type { Subscription } from '@src/types/subscription'
import { toDate, type DtoRecord } from './dto'

export interface SubscriptionDto extends DtoRecord {
  id: string
  clientId: string
  userId: string
  fromDate: string
  createdOn: string
}

export const toSubscription = (dto: SubscriptionDto): Subscription => ({
  id: dto.id,
  clientId: dto.clientId,
  userId: dto.userId,
  fromDate: toDate(dto.fromDate),
  createdOn: toDate(dto.createdOn),
})
