import type { SelectOption } from '@src/components/Form/ControlledSelect'
import type { Choice } from '@src/types/form-template'
import type { Language } from './useLabel'

/**
 * A choice field's options in template order: archived choices are hidden, except a selected one, shown disabled so the
 * value stays visible (and valid) until it is changed.
 */
export const getChoiceOptions = (choices: Choice[], selected: unknown, language: Language): SelectOption[] => {
  const selectedIds = new Set(Array.isArray(selected) ? selected : [selected])
  return choices
    .filter((choice) => !choice.isArchived || selectedIds.has(choice.id))
    .map((choice) => ({ value: choice.id, label: choice.labels[language], disabled: choice.isArchived }))
}

/** A combobox: options sorted by label in the app's language, after an empty option, as in the old app. */
export const getComboboxOptions = (choices: Choice[], selected: unknown, language: Language): SelectOption[] => [
  { value: '', label: '' },
  ...getChoiceOptions(choices, selected, language).sort((a, b) => a.label.localeCompare(b.label, language)),
]
