import { useEffect } from 'react'
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form'

/**
 * Re-checks `dependent` when `source` changes, once `dependent` was touched, is invalid or the form was submitted: a
 * rule comparing the two follows the field it depends on. `onTouched` alone re-checks only the field being typed in.
 */
export const useDependentValidation = <T extends FieldValues>(
  form: UseFormReturn<T>,
  source: FieldPath<T>,
  dependent: FieldPath<T>,
) => {
  useEffect(() => {
    const { unsubscribe } = form.watch((_values, { name }) => {
      if (name !== source) return
      const { isTouched, invalid } = form.getFieldState(dependent)
      if (isTouched || invalid || form.formState.isSubmitted) void form.trigger(dependent)
    })
    return unsubscribe
  }, [form, source, dependent])
}
