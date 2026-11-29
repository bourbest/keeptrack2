import { dateOnlyFromIso, dateOnlyToIso } from '@src/types/date-only'
import type { UploadedFile } from '@src/types/uploaded-file'
import { passthroughOf, toDate, withoutReserved, type DtoRecord } from './dto'

export interface UploadedFileDto extends DtoRecord {
  id: string
  clientId: string
  name: string
  uri: string
  documentDate: string
  ownerId?: string
  authorName?: string
  authorRole?: string | null
  isArchived?: boolean
  createdOn: string
  modifiedOn: string
}

const FILE_KEYS = [
  'id',
  'clientId',
  'name',
  'uri',
  'documentDate',
  'ownerId',
  'authorName',
  'authorRole',
  'isArchived',
  'createdOn',
  'modifiedOn',
]

export const toUploadedFile = (dto: UploadedFileDto): UploadedFile => ({
  id: dto.id,
  clientId: dto.clientId,
  name: dto.name,
  uri: dto.uri,
  documentDate: dateOnlyFromIso(dto.documentDate),
  ownerId: String(dto.ownerId),
  authorName: dto.authorName ?? '',
  authorRole: dto.authorRole ?? null,
  isArchived: dto.isArchived === true,
  createdOn: toDate(dto.createdOn),
  modifiedOn: toDate(dto.modifiedOn),
  passthrough: passthroughOf(dto, FILE_KEYS),
})

export const toUploadedFileDto = ({ passthrough, ...file }: UploadedFile): UploadedFileDto => ({
  ...withoutReserved(passthrough),
  ...file,
  documentDate: dateOnlyToIso(file.documentDate),
  createdOn: file.createdOn.toISOString(),
  modifiedOn: file.modifiedOn.toISOString(),
})
