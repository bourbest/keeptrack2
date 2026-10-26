import { TextField, type TextFieldProps } from '@mui/material'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

export type ControlledNumberFieldProps<T extends FieldValues> = Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'error' | 'type'
> & {
  control: Control<T>
  /** A `number`, `null` when empty. */
  name: FieldPath<T>
}

/** The browser's number input; an empty or unreadable entry gives `null`. */
const ControlledNumberField = <T extends FieldValues>({
  control,
  name,
  helperText,
  ...props
}: ControlledNumberFieldProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <TextField
      {...props}
      type="number"
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={(event) => field.onChange(event.target.value === '' ? null : Number(event.target.value))}
      onBlur={field.onBlur}
      disabled={props.disabled ?? field.disabled}
      error={!!error}
      helperText={error ?? helperText}
    />
  )
}

export default ControlledNumberField
