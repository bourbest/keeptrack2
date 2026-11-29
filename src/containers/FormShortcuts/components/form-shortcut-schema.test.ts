import '@src/i18n/yup-locale'
import { describe, expect, it } from 'vitest'
import { ValidationError } from 'yup'
import { formShortcutSchema } from './form-shortcut-schema'

describe('form shortcut schema', () => {
  it('defaults to a template-less shortcut named in each language', () => {
    expect(formShortcutSchema.getDefault()).toEqual({
      formTemplateId: '',
      labels: { fr: 'Nouveau raccourci', en: 'New shortcut' },
    })
  })

  it('requires the template and both labels, trimmed', () => {
    const invalid = { formTemplateId: '', labels: { fr: '   ', en: '' } }
    try {
      formShortcutSchema.validateSync(invalid, { abortEarly: false })
      expect.unreachable()
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error
      expect(error.inner.map((inner) => inner.path).sort((a, b) => String(a).localeCompare(String(b)))).toEqual([
        'formTemplateId',
        'labels.en',
        'labels.fr',
      ])
    }
    expect(formShortcutSchema.validateSync({ formTemplateId: 't1', labels: { fr: ' a ', en: ' b ' } })).toEqual({
      formTemplateId: 't1',
      labels: { fr: 'a', en: 'b' },
    })
  })
})
