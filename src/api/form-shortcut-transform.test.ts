import { describe, expect, it } from 'vitest'
import { toFormShortcut, toFormShortcutDto, type FormShortcutDto } from './form-shortcut-transform'

describe('form shortcut conversion', () => {
  const dto: FormShortcutDto = {
    id: 's1',
    formTemplateId: 't1',
    labels: { fr: 'Note', en: 'Note' },
    isArchived: true,
    createdOn: '2024-03-01T20:00:00.000Z',
    modifiedOn: '2024-03-02T20:00:00.000Z',
    legacy: 'kept',
  }

  it('reads the dates and keeps only unknown attributes in the passthrough', () => {
    expect(toFormShortcut(dto)).toEqual({
      id: 's1',
      formTemplateId: 't1',
      labels: { fr: 'Note', en: 'Note' },
      isArchived: true,
      createdOn: new Date('2024-03-01T20:00:00.000Z'),
      modifiedOn: new Date('2024-03-02T20:00:00.000Z'),
      passthrough: { legacy: 'kept' },
    })
  })

  it('reads a missing or false isArchived as false', () => {
    expect(toFormShortcut({ ...dto, isArchived: undefined }).isArchived).toBe(false)
    expect(toFormShortcut({ ...dto, isArchived: false }).isArchived).toBe(false)
  })

  it('round-trips without loss', () => {
    expect(toFormShortcutDto(toFormShortcut(dto))).toEqual(dto)
  })

  it('strips reserved passthrough keys and sends a new shortcut without id nor dates', () => {
    const { id: _id, createdOn: _c, modifiedOn: _m, ...unsaved } = toFormShortcut(dto)
    const created = toFormShortcutDto({ ...unsaved, passthrough: { legacy: 'kept', '#stash': 1 } })
    expect(created).toEqual({
      legacy: 'kept',
      formTemplateId: 't1',
      labels: { fr: 'Note', en: 'Note' },
      isArchived: true,
    })
    expect(created).not.toHaveProperty('id')
  })
})
