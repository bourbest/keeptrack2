import { TextField, type TextFieldProps } from '@mui/material'
import type { DateOnly } from '@src/types/date-only'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

export type ControlledDateFieldProps<T extends FieldValues> = Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'error' | 'type'
> & {
  control: Control<T>
  /** A `DateOnly`, `null` when empty. */
  name: FieldPath<T>
  min?: DateOnly | null
  max?: DateOnly | null
}

/** The browser's date input: its value is already `'YYYY-MM-DD'`; shown in the browser's language. */
const ControlledDateField = <T extends FieldValues>({
  control,
  name,
  min,
  max,
  helperText,
  slotProps,
  ...props
}: ControlledDateFieldProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <TextField
      {...props}
      type="date"
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={(event) => field.onChange(event.target.value || null)}
      onBlur={field.onBlur}
      disabled={props.disabled ?? field.disabled}
      error={!!error}
      helperText={error ?? helperText}
      slotProps={{
        ...slotProps,
        inputLabel: { shrink: true },
        htmlInput: { min: min ?? undefined, max: max ?? undefined },
      }}
    />
  )
}

export default ControlledDateField
