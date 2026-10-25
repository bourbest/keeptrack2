import { TextField, type TextFieldProps } from '@mui/material'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

export type ControlledTextFieldProps<T extends FieldValues> = Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'error'
> & {
  control: Control<T>
  name: FieldPath<T>
}

const ControlledTextField = <T extends FieldValues>({
  control,
  name,
  helperText,
  ...props
}: ControlledTextFieldProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <TextField
      {...props}
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={field.onChange}
      onBlur={field.onBlur}
      disabled={props.disabled ?? field.disabled}
      error={!!error}
      helperText={error ?? helperText}
    />
  )
}

export default ControlledTextField
