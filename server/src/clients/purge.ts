import type { Document } from 'mongodb'
import type { Collections } from '../db/collections'
import { toWire } from '../db/convert'

const RETENTION_YEARS = 7

/** What the purge lists, as the old `findUpdatedBefore` projected it. */
export interface PurgeCandidate {
  id: string
  maxModificationDate: string
  firstName?: string
  lastName?: string
  gender?: string
  createdOn?: string
  clientTypeId?: string
}

/** The retention limit: 7 years before `now`. */
export const purgeLimit = (now: Date) => {
  const limit = new Date(now)
  limit.setFullYear(limit.getFullYear() - RETENTION_YEARS)
  return limit
}

/**
 * Client files whose last change (the file, its documents, its uploaded files) is older than 7 years: the old
 * `ClientRepository.findUpdatedBefore` aggregation, plus the documents whose `clientId` is stored as a string (the mock
 * compares ids whatever their form; the old `$lookup` missed them). MongoDB 4.0: `$toString` is available, nothing
 * newer is used. Blocked files are not left out (as before, backend.md [10], postponed).
 */
export const purgeCandidates = async (collections: Collections, now = new Date()): Promise<PurgeCandidate[]> => {
  const pipeline: Document[] = [
    { $addFields: { hexId: { $toString: '$_id' } } },
    { $lookup: { from: 'ClientDocument', localField: '_id', foreignField: 'clientId', as: 'documents' } },
    { $lookup: { from: 'ClientDocument', localField: 'hexId', foreignField: 'clientId', as: 'hexDocuments' } },
    { $lookup: { from: 'UploadedFile', localField: '_id', foreignField: 'clientId', as: 'uploadedFiles' } },
    {
      $addFields: {
        maxDocumentModifiedOn: { $max: '$documents.modifiedOn' },
        maxHexDocumentModifiedOn: { $max: '$hexDocuments.modifiedOn' },
        maxUploadedFileModifiedOn: { $max: '$uploadedFiles.modifiedOn' },
      },
    },
    {
      $addFields: {
        maxModificationDate: {
          $max: ['$modifiedOn', '$maxDocumentModifiedOn', '$maxHexDocumentModifiedOn', '$maxUploadedFileModifiedOn'],
        },
      },
    },
    { $match: { maxModificationDate: { $lt: purgeLimit(now) } } },
    {
      $project: {
        _id: 1,
        maxModificationDate: 1,
        firstName: 1,
        lastName: 1,
        gender: 1,
        createdOn: 1,
        clientTypeId: 1,
      },
    },
  ]
  const docs = await collections.clientFiles.aggregate(pipeline).toArray()
  return docs.map((doc) => {
    const { _id, ...rest } = toWire(doc)
    return { id: _id as string, ...rest } as PurgeCandidate
  })
}
