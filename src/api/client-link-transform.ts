import type { ClientLink } from '@src/types/client-link'
import { toClient } from './client-transform'
import { toDate, type DtoRecord } from './dto'

export interface ClientLinkDto extends DtoRecord {
  id: string
  clientId1: string
  clientId2: string
  /** The other end, joined by the server. */
  client: DtoRecord | null
  createdOn: string
}

export const toClientLink = (clientId: string, dto: ClientLinkDto): ClientLink => ({
  id: dto.id,
  clientId,
  otherClientId: dto.clientId1 === clientId ? dto.clientId2 : dto.clientId1,
  otherClient: dto.client && toClient(dto.client),
  createdOn: toDate(dto.createdOn),
})
