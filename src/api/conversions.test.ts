import { CLIENT_FORM_ID, EVOLUTIVE_NOTE_FORM_ID } from '@keeptrack/shared/system-forms'
import type { Notification } from '@src/types/notification'
import { describe, expect, it } from 'vitest'
import { toAccount, toAccountDto, toBlockedFile } from './account-transform'
import { toClientDocument, toClientDocumentDto, toIncompleteDocument } from './document-transform'
import { fromDtoValues, pageQuery, toItems, toNullableDateOnly, toNullableNumber, toPage } from './dto'
import { accountFixtures } from './fixtures/accounts'
import { clientFixtures } from './fixtures/clients'
import { countNotifications, findOrphans, toNotification } from './notification-transform'

describe('field values', () => {
  it('reads stored timestamps as days, leaves the rest', () => {
    expect(
      fromDtoValues({
        date: '2024-03-01T00:00:00.000Z',
        // An old entry stored at local noon keeps its UTC day.
        noon: '2024-03-01T16:00:00.000Z',
        text: '2024-03-01',
        list: ['1', '2'],
        phone: { value: '418-555-0000', messageOption: '2' },
      }),
    ).toEqual({
      date: '2024-03-01',
      noon: '2024-03-01',
      text: '2024-03-01',
      list: ['1', '2'],
      phone: { value: '418-555-0000', messageOption: '2' },
    })
  })

  it('leaves a string that only contains a timestamp, reads a nested one', () => {
    expect(
      fromDtoValues({
        prefixed: 'le 2024-03-01T00:00:00.000Z',
        suffixed: '2024-03-01T00:00:00.000Z (corrigé)',
        nested: { date: '2024-03-01T00:00:00.000Z', list: ['2024-03-01T00:00:00.000Z'], none: null },
      }),
    ).toEqual({
      prefixed: 'le 2024-03-01T00:00:00.000Z',
      suffixed: '2024-03-01T00:00:00.000Z (corrigé)',
      nested: { date: '2024-03-01', list: ['2024-03-01T00:00:00.000Z'], none: null },
    })
  })

  it.each([
    [600, 600],
    ['600', 600],
    [' 12.5 ', 12.5],
    ['', null],
    ['   ', null],
    ['abc', null],
    [Number.NaN, null],
    [Infinity, null],
    [null, null],
    [undefined, null],
    [true, null],
  ])('reads the number %j as %j', (value, expected) => {
    expect(toNullableNumber(value)).toBe(expected)
  })

  it.each([
    ['2024-03-01', '2024-03-01'],
    ['2024-03-01T16:00:00.000Z', '2024-03-01'],
    ['2024-13-01', null],
    ['2025-02-29', null],
    ['2024-3-1', null],
    ['', null],
    [20240301, null],
    [null, null],
  ])('reads the stored day %j as %j', (value, expected) => {
    expect(toNullableDateOnly(value)).toBe(expected)
  })
})

describe('document conversion', () => {
  const dto = {
    id: 'd1',
    formId: EVOLUTIVE_NOTE_FORM_ID,
    clientId: 'c1',
    status: 'DRAFT' as const,
    documentDate: '2024-03-01T00:00:00.000Z',
    values: { minutes: '30', note: '<p>x</p>' },
    ownerId: 'u1',
    authorName: 'A B',
    authorRole: 'INTER',
    isArchived: false,
    createdOn: '2024-03-01T20:00:00.000Z',
    modifiedOn: '2024-03-02T20:00:00.000Z',
    intervenantId: 'legacy',
  }

  it('round-trips without loss and writes the day at UTC midnight', () => {
    const document = toClientDocument(dto)
    expect(document).toMatchObject({ status: 'draft', documentDate: '2024-03-01' })
    expect(toClientDocumentDto(document)).toEqual(dto)
  })

  it('keeps only unknown attributes in the passthrough', () => {
    expect(toClientDocument(dto).passthrough).toEqual({ intervenantId: 'legacy' })
  })

  // The old app kept the time of day: 12 h to 21 h UTC for a document's day, Montreal midnight for a date value.
  it.each([
    ['2019-06-14T20:45:00.000Z', '2024-06-14T04:00:00.000Z', '2019-06-14', '2024-06-14'],
    ['2019-03-08T17:00:00.000Z', '2024-01-12T05:00:00.000Z', '2019-03-08', '2024-01-12'],
    ['2019-06-14T23:30:00.000Z', null, '2019-06-14', null],
    ['2019-06-15T03:30:00.000Z', null, '2019-06-15', null],
  ])('reads a day stored at %s as its UTC day, written back at its UTC midnight', (stored, value, day, valueDay) => {
    const document = toClientDocument({ ...dto, documentDate: stored, values: { c6: value } })
    expect(document).toMatchObject({ documentDate: day, values: { c6: valueDay } })
    expect(toClientDocumentDto(document)).toMatchObject({
      documentDate: `${day}T00:00:00.000Z`,
      values: { c6: valueDay },
    })
  })

  it('round-trips a complete, archived document', () => {
    const complete = { ...dto, status: 'COMPLETE' as const, isArchived: true }
    const document = toClientDocument(complete)
    expect(document).toMatchObject({ status: 'complete', isArchived: true })
    expect(toClientDocumentDto(document)).toEqual(complete)
  })
})

describe('incomplete document conversion', () => {
  const documentDto = {
    id: 'd1',
    formId: EVOLUTIVE_NOTE_FORM_ID,
    clientId: 'c1',
    status: 'DRAFT' as const,
    documentDate: '2024-03-01T00:00:00.000Z',
    values: {},
    ownerId: 'u1',
    createdOn: '2024-03-01T20:00:00.000Z',
    modifiedOn: '2024-03-02T20:00:00.000Z',
  }

  it('reads the document with its client file, the missing author as empty', () => {
    const incomplete = toIncompleteDocument({ ...documentDto, client: clientFixtures[0] })
    expect(incomplete).toMatchObject({ id: 'd1', authorName: '', authorRole: null })
    expect(incomplete.client).toMatchObject({ id: clientFixtures[0].id })
    expect(incomplete.client?.values).toMatchObject({ firstName: 'Irina', lastName: 'Clement' })
  })

  it('keeps a missing client file as null', () => {
    expect(toIncompleteDocument({ ...documentDto, client: null }).client).toBeNull()
  })
})

describe('list helpers', () => {
  it('asks for a page sorted by full name', () => {
    expect(pageQuery({ page: 2, pageSize: 25 })).toEqual({
      page: 2,
      limit: 25,
      sortby: 'fullname',
      sortdirection: 'asc',
    })
    expect(pageQuery({ page: 1, pageSize: 10, sortDirection: 'desc' }).sortdirection).toBe('desc')
  })

  it('converts the entities of a list and of a page', () => {
    const dto = { totalCount: 7, entities: [1, 2, 3] }
    expect(toItems(dto, (n) => n * 2)).toEqual([2, 4, 6])
    expect(toPage(dto, (n) => n * 2)).toEqual({ totalCount: 7, items: [2, 4, 6] })
  })
})

describe('account conversion', () => {
  it('maps roles to permissions, purge derived from client file creation', () => {
    const intervenant = toAccount(accountFixtures.find((a) => a.username === 'intervenant')!)
    expect(intervenant.permissions).toEqual(['clientFiles.access', 'clientFiles.purge', 'clientFiles.readContent'])
  })

  it('keeps unknown roles and attributes, never sends the stored password', () => {
    const account = toAccount(accountFixtures.find((a) => a.username === 'coordo')!)
    const back = toAccountDto({ ...account, permissions: [...account.permissions, 'clientFiles.access'] })
    expect(back.roles).toEqual(['formsManager', 'statsProducer', 'usersManager', 'canCreateClientFiles', 'legacyRole'])
    expect(back.email).toBe('coordo@example.com')
    expect(back).not.toHaveProperty('#otherRoles')
    // A known role goes with its permission; only the unknown ones are kept as they were.
    const revoked = toAccountDto({
      ...account,
      permissions: account.permissions.filter((p) => p !== 'accounts.manage'),
    })
    expect(revoked.roles).toEqual(['formsManager', 'statsProducer', 'legacyRole'])
    expect(toAccountDto(account, 'secret')).toMatchObject({ password: 'secret', confirmPassword: 'secret' })
  })

  it('keeps only unknown attributes in the passthrough', () => {
    expect(toAccount(accountFixtures.find((a) => a.username === 'intervenant')!).passthrough).toEqual({})
    expect(toAccount(accountFixtures.find((a) => a.username === 'coordo')!).passthrough).toEqual({
      email: 'coordo@example.com',
      '#otherRoles': ['legacyRole'],
    })
  })

  it('writes back exactly the wire shape it read', () => {
    for (const fixture of accountFixtures) expect(toAccountDto(toAccount(fixture))).toEqual(fixture)
  })

  it('round-trips an archived account without organism role', () => {
    const archived = { ...accountFixtures[0], organismRole: null, isArchived: true }
    expect(toAccount(archived)).toMatchObject({ organismRole: null, isArchived: true })
    expect(toAccountDto(toAccount(archived))).toEqual(archived)
    const { organismRole: _role, isArchived: _archived, ...legacy } = accountFixtures[0]
    expect(toAccount(legacy as typeof archived)).toMatchObject({ organismRole: null, isArchived: false })
  })

  it('round-trips a legacy email null or empty (legacy-accounts.ts) untouched', () => {
    for (const email of [null, '']) {
      const legacy = { ...accountFixtures[0], email }
      expect(toAccountDto(toAccount(legacy))).toEqual(legacy)
    }
  })

  it('sends no id or dates for an unsaved account', () => {
    const { id: _id, createdOn: _created, modifiedOn: _modified, passthrough, ...rest } = toAccount(accountFixtures[0])
    const dto = toAccountDto({ ...rest, passthrough })
    expect(Object.keys(dto).sort()).toEqual(
      ['firstName', 'isArchived', 'lastName', 'organismRole', 'roles', 'username'].sort(),
    )
  })
})

describe('blocked file conversion', () => {
  const dto = { id: 'b1', userId: 'u1', clientId: clientFixtures[0].id, client: null }

  it('reads the ids and the joined client file', () => {
    const blocked = toBlockedFile({ ...dto, client: clientFixtures[0] })
    expect(blocked).toMatchObject({ id: 'b1', userId: 'u1', clientId: clientFixtures[0].id })
    expect(blocked.client?.id).toBe(clientFixtures[0].id)
  })

  it('has no client when the file no longer exists', () => {
    expect(toBlockedFile(dto).client).toBeNull()
  })
})

describe('notifications', () => {
  const dto = (type: string, formId: string | null, clientId = 'c1', targetId = 't1') => ({
    id: `${type}-${formId}-${targetId}`,
    type,
    clientId,
    formId,
    targetId,
    createdOn: '2024-03-01T20:00:00.000Z',
  })

  it('derives the subject from the type and the template', () => {
    expect(toNotification(dto('CLIENT_DOCUMENT_CREATED', EVOLUTIVE_NOTE_FORM_ID))?.subject).toBe('note')
    expect(toNotification(dto('CLIENT_DOCUMENT_MODIFIED', CLIENT_FORM_ID))?.subject).toBe('document')
    expect(toNotification(dto('CLIENT_FILE_CREATED', null))?.subject).toBe('file')
    expect(toNotification(dto('CLIENT_LINK_CREATED', null))?.subject).toBe('link')
    expect(toNotification(dto('CLIENT_ARCHIVED', null))).toBeNull()
  })

  it('counts distinct targets, a creation first', () => {
    const notifications = [
      dto('CLIENT_DOCUMENT_MODIFIED', EVOLUTIVE_NOTE_FORM_ID, 'c1', 'n1'),
      dto('CLIENT_DOCUMENT_CREATED', EVOLUTIVE_NOTE_FORM_ID, 'c1', 'n1'),
      dto('CLIENT_DOCUMENT_MODIFIED', EVOLUTIVE_NOTE_FORM_ID, 'c1', 'n2'),
      dto('CLIENT_DOCUMENT_MODIFIED', CLIENT_FORM_ID, 'c1', 'd1'),
      { ...dto('CLIENT_DOCUMENT_MODIFIED', CLIENT_FORM_ID, 'c1', 'd1'), id: 'again' },
      dto('CLIENT_DOCUMENT_CREATED', CLIENT_FORM_ID, 'c1', 'd2'),
      dto('CLIENT_FILE_CREATED', null, 'c1', 'f1'),
      dto('CLIENT_LINK_CREATED', null, 'c1', 'l1'),
      { ...dto('CLIENT_LINK_CREATED', null, 'c2', 'l1'), id: 'other end' },
    ].map((n) => toNotification(n)!) satisfies Notification[]

    const counts = countNotifications(notifications)
    expect(counts.byClient.get('c1')).toEqual({
      newNotes: 1,
      updatedNotes: 1,
      newDocuments: 1,
      updatedDocuments: 1,
      newFiles: 1,
      newLinks: 1,
    })
    expect(counts.byClient.get('c2')).toMatchObject({ newLinks: 1 })
    expect(counts.byClientSubject.get('c1')).toEqual({ note: 2, document: 2, file: 1, link: 1 })
    expect(counts.byTarget.get('n1')).toMatchObject({ subject: 'note', status: 'created' })
    expect(counts.byTarget.get('n1')?.notificationIds).toHaveLength(2)
    expect(counts.byTarget.get('d1')?.status).toBe('modified')
    expect(counts.byTarget.get('d1')?.notificationIds).toContain('again')
    expect(counts.byTarget.get('l1')?.notificationIds).toContain('other end')
    expect(counts.byClient.get('c3')).toBeUndefined()
  })

  it('finds the notifications whose target is missing from a loaded list', () => {
    const notifications = [
      dto('CLIENT_DOCUMENT_CREATED', CLIENT_FORM_ID, 'c1', 'd1'),
      dto('CLIENT_DOCUMENT_CREATED', CLIENT_FORM_ID, 'c1', 'archived'),
      dto('CLIENT_DOCUMENT_CREATED', EVOLUTIVE_NOTE_FORM_ID, 'c1', 'n1'),
      dto('CLIENT_DOCUMENT_CREATED', CLIENT_FORM_ID, 'c2', 'elsewhere'),
      dto('CLIENT_FILE_CREATED', null, 'c1', 'deleted file'),
    ].map((n) => toNotification(n)!)

    const orphans = findOrphans(notifications, 'c1', ['note', 'document'], new Set(['d1', 'n1']))
    expect(orphans.map((n) => n.targetId)).toEqual(['archived'])
  })
})
