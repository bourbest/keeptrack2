import { MenuItem, TextField, type TextFieldProps } from '@mui/material'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

export interface SelectOption {
  value: string | number
  label: string
  /** Shown but not selectable (an archived choice that is the current value). */
  disabled?: boolean
}

export type ControlledSelectProps<T extends FieldValues> = Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'error' | 'select' | 'children'
> & {
  control: Control<T>
  name: FieldPath<T>
  options: SelectOption[]
}

const ControlledSelect = <T extends FieldValues>({
  control,
  name,
  options,
  helperText,
  ...props
}: ControlledSelectProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <TextField
      {...props}
      select
      name={field.name}
      inputRef={field.ref}
      value={field.value ?? ''}
      onChange={field.onChange}
      onBlur={field.onBlur}
      disabled={props.disabled ?? field.disabled}
      error={!!error}
      helperText={error ?? helperText}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value} disabled={option.disabled}>
          {/* An empty option keeps a line's height. */}
          {option.label || ' '}
        </MenuItem>
      ))}
    </TextField>
  )
}

export default ControlledSelect
