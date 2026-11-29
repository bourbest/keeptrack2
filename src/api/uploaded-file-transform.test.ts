import { describe, expect, it } from 'vitest'
import { toUploadedFile, toUploadedFileDto, type UploadedFileDto } from './uploaded-file-transform'

describe('uploaded file conversion', () => {
  const dto: UploadedFileDto = {
    id: 'f1',
    clientId: 'c1',
    name: 'report.pdf',
    uri: 'c1/report.pdf',
    documentDate: '2024-02-10T00:00:00.000Z',
    ownerId: 'u1',
    authorName: 'Jane Roe',
    authorRole: 'DOCTOR',
    isArchived: true,
    createdOn: '2024-03-01T10:00:00.000Z',
    modifiedOn: '2024-03-02T11:00:00.000Z',
    legacy: 'kept',
  }

  it('converts a file, keeping unknown attributes aside', () => {
    expect(toUploadedFile(dto)).toEqual({
      id: 'f1',
      clientId: 'c1',
      name: 'report.pdf',
      uri: 'c1/report.pdf',
      documentDate: '2024-02-10',
      ownerId: 'u1',
      authorName: 'Jane Roe',
      authorRole: 'DOCTOR',
      isArchived: true,
      createdOn: new Date('2024-03-01T10:00:00.000Z'),
      modifiedOn: new Date('2024-03-02T11:00:00.000Z'),
      passthrough: { legacy: 'kept' },
    })
  })

  it('defaults a missing author and archive flag', () => {
    const file = toUploadedFile({ ...dto, authorName: undefined, authorRole: undefined, isArchived: undefined })
    expect(file).toMatchObject({ authorName: '', authorRole: null, isArchived: false })
  })

  it('sends a file back as it was read', () => {
    expect(toUploadedFileDto(toUploadedFile(dto))).toEqual(dto)
  })

  it('does not send back the reserved passthrough', () => {
    const file = toUploadedFile({ ...dto, '#stash': 1 })
    expect(toUploadedFileDto(file)).toEqual(dto)
  })
})
