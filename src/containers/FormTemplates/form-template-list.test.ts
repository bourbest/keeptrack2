import { toFormTemplate } from '@src/api/form-template-transform'
import { meetingTemplate } from '@src/api/fixtures/form-templates'
import type { FormTemplate } from '@src/types/form-template'
import { describe, expect, it } from 'vitest'
import { filterTemplates } from './form-template-list'

describe('filterTemplates', () => {
  const base = toFormTemplate(meetingTemplate)
  const template = (id: string, name: string, isArchived = false): FormTemplate => ({ ...base, id, name, isArchived })
  const templates = [
    template('b', 'Bilan'),
    template('e', 'Évaluation'),
    template('a', 'Accueil'),
    template('x', 'Ancien', true),
  ]
  const ids = (search: string, archived = false) =>
    filterTemplates(templates, { search, archived }, 'fr').map((item) => item.id)

  it('sorts the view by name', () => {
    expect(ids('')).toEqual(['a', 'b', 'e'])
    expect(ids('', true)).toEqual(['x'])
  })

  it('keeps the names that start with the search, case and accents ignored', () => {
    expect(ids('eva')).toEqual(['e'])
    expect(ids(' A ')).toEqual(['a'])
    expect(ids('lan')).toEqual([])
  })

  it('folds case to lower case', () => {
    const named = [template('s', 'Maßstab')]
    expect(filterTemplates(named, { search: 'MAẞ', archived: false }, 'fr')).toHaveLength(1)
  })
})
