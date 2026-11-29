import { toFormTemplate } from '@src/api/form-template-transform'
import { clientFormTemplate } from '@src/api/fixtures/form-templates'
import { parseDateOnly } from '@src/types/date-only'
import { describe, expect, it } from 'vitest'
import { getAddedFieldsTemplate, getAge, isSystemValueField } from './client-view'

const day = parseDateOnly

describe('getAge', () => {
  it('counts the birthday as reached on the day itself', () => {
    expect(getAge(day('1990-03-15'), day('2026-03-14'))).toBe(35)
    expect(getAge(day('1990-03-15'), day('2026-03-15'))).toBe(36)
    expect(getAge(day('1990-12-31'), day('2026-01-01'))).toBe(35)
  })

  it('gives 0 the first year and nothing for a birth date to come', () => {
    expect(getAge(day('2026-01-01'), day('2026-10-25'))).toBe(0)
    expect(getAge(day('2026-10-26'), day('2026-10-25'))).toBeNull()
  })

  it('reaches a February 29 birthday on March 1 in a common year', () => {
    expect(getAge(day('2000-02-29'), day('2026-02-28'))).toBe(25)
    expect(getAge(day('2000-02-29'), day('2026-03-01'))).toBe(26)
  })
})

describe('getAddedFieldsTemplate', () => {
  const template = toFormTemplate(clientFormTemplate)

  it('keeps only the fields the organism added, in their grids', () => {
    const added = getAddedFieldsTemplate(template)
    expect(added.grids.map((grid) => grid.id)).toEqual(['c18'])
    expect(added.grids[0].fields.map((field) => field.id)).toEqual(['c19', 'c20'])
  })

  it('treats a nested value as its root key', () => {
    expect(isSystemValueField('mainPhoneNumber.messageOption')).toBe(true)
    expect(isSystemValueField('address')).toBe(true)
    expect(isSystemValueField('c19')).toBe(false)
  })

  it('leaves no grid when nothing was added', () => {
    const systemOnly = { ...template, grids: template.grids.filter((grid) => grid.id !== 'c18') }
    expect(getAddedFieldsTemplate(systemOnly).grids).toEqual([])
  })
})
