import { Search } from 'lucide-react'
import { ReactElement } from 'react'
import type { FieldPath, FieldValues } from 'react-hook-form'
import ControlledDebouncedTextField, { type ControlledDebouncedTextFieldProps } from './ControlledDebouncedTextField'

export type ControlledSearchFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = Omit<ControlledDebouncedTextFieldProps<TFieldValues, TName>, 'startIcon'>

/**
 * The unified search field: a {@link ControlledDebouncedTextField} that always
 * wears the shared search look — a leading magnifier and the base's trailing clear
 * (`×`) button. Bind it to react-hook-form via `control` + `name` like any other
 * field; an empty string is stored as `null`, and the value is debounced before it
 * reaches form state (`debounceTime`, default 300; pass `0` for instant filtering
 * over an in-memory list).
 *
 * Built for `useSearchDialog`'s query box, but usable anywhere a search input is
 * needed so every search field looks and behaves the same.
 */
const ControlledSearchField = <TName extends FieldPath<TFieldValues>, TFieldValues extends FieldValues = FieldValues>(
  props: ControlledSearchFieldProps<TFieldValues, TName>,
): ReactElement => {
  // Spread first so the magnifier can't be overridden — the search look is owned.
  return <ControlledDebouncedTextField {...props} startIcon={Search} />
}

export default ControlledSearchField
