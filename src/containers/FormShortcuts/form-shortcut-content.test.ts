import { toFormTemplate } from '@src/api/form-template-transform'
import { seedFormTemplates } from '@src/api/fixtures/form-templates'
import type { FormShortcut } from '@src/types/form-shortcut'
import type { FormTemplate } from '@src/types/form-template'
import { describe, expect, it } from 'vitest'
import { getShortcutTemplates } from './form-shortcut-content'

describe('getShortcutTemplates', () => {
  const base = toFormTemplate(seedFormTemplates[2])
  const template = (id: string, name: string, patch: Partial<FormTemplate> = {}): FormTemplate => ({
    ...base,
    id,
    name,
    isArchived: false,
    preventShortcut: false,
    ...patch,
  })
  const shortcut = (id: string, formTemplateId: string): FormShortcut => ({
    id,
    formTemplateId,
    labels: { fr: id, en: id },
    isArchived: false,
    createdOn: new Date(),
    modifiedOn: new Date(),
  })
  const templates = [
    template('b', 'Bilan'),
    template('a', 'Évaluation'),
    template('c', 'Accueil'),
    template('archived', 'Archivé', { isArchived: true }),
    template('prevented', 'Fiche', { preventShortcut: true }),
  ]
  const ids = (list: FormTemplate[]) => list.map((item) => item.id)

  it('keeps the usable templates, sorted by name in the language', () => {
    expect(ids(getShortcutTemplates(templates, [], undefined, 'fr'))).toEqual(['c', 'b', 'a'])
  })

  it('leaves out the templates of the other shortcuts', () => {
    const shortcuts = [shortcut('s1', 'b'), shortcut('s2', 'a')]
    expect(ids(getShortcutTemplates(templates, shortcuts, undefined, 'fr'))).toEqual(['c'])
    expect(ids(getShortcutTemplates(templates, shortcuts, shortcuts[0], 'fr'))).toEqual(['c', 'b'])
  })

  it("keeps the edited shortcut's template, even archived or prevented", () => {
    expect(ids(getShortcutTemplates(templates, [], shortcut('s1', 'archived'), 'fr'))).toContain('archived')
    expect(ids(getShortcutTemplates(templates, [], shortcut('s1', 'prevented'), 'fr'))).toContain('prevented')
  })
})
