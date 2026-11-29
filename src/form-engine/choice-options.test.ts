import type { Choice } from '@src/types/form-template'
import { describe, expect, it } from 'vitest'
import { getChoiceOptions, getComboboxOptions } from './choice-options'

const choice = (id: string, fr: string, en: string, isArchived = false): Choice => ({
  id,
  labels: { fr, en },
  isArchived,
  isSystem: false,
})

const choices = [choice('1', 'Zèbre', 'Zebra'), choice('2', 'Ancien', 'Old', true), choice('3', 'Abeille', 'Bee')]

describe('getChoiceOptions', () => {
  it('lists the active choices in template order, labelled in the language', () => {
    expect(getChoiceOptions(choices, undefined, 'fr')).toEqual([
      { value: '1', label: 'Zèbre', disabled: false },
      { value: '3', label: 'Abeille', disabled: false },
    ])
    expect(getChoiceOptions(choices, undefined, 'en').map((option) => option.label)).toEqual(['Zebra', 'Bee'])
  })

  it('keeps an archived choice that is selected, disabled', () => {
    expect(getChoiceOptions(choices, '2', 'fr')).toEqual([
      { value: '1', label: 'Zèbre', disabled: false },
      { value: '2', label: 'Ancien', disabled: true },
      { value: '3', label: 'Abeille', disabled: false },
    ])
  })

  it('keeps archived choices selected in a list value', () => {
    expect(getChoiceOptions(choices, ['2', '3'], 'fr').map((option) => option.value)).toEqual(['1', '2', '3'])
  })

  it('hides an archived choice that is not selected', () => {
    expect(getChoiceOptions(choices, ['1'], 'fr').map((option) => option.value)).toEqual(['1', '3'])
  })
})

describe('getComboboxOptions', () => {
  it('puts an empty option first, then the options sorted by label in the language', () => {
    expect(getComboboxOptions(choices, undefined, 'fr')).toEqual([
      { value: '', label: '' },
      { value: '3', label: 'Abeille', disabled: false },
      { value: '1', label: 'Zèbre', disabled: false },
    ])
    expect(getComboboxOptions(choices, '2', 'en').map((option) => option.label)).toEqual(['', 'Bee', 'Old', 'Zebra'])
  })
})
