import { Checkbox, FormControl, FormControlLabel, FormHelperText } from '@mui/material'
import type { ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

export interface ControlledCheckboxProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: ReactNode
  helperText?: ReactNode
  disabled?: boolean
}

const ControlledCheckbox = <T extends FieldValues>({
  control,
  name,
  label,
  helperText,
  disabled,
}: ControlledCheckboxProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <FormControl error={!!error} disabled={disabled ?? field.disabled}>
      <FormControlLabel
        label={label}
        control={
          <Checkbox
            name={field.name}
            slotProps={{ input: { ref: field.ref } }}
            checked={!!field.value}
            onChange={(event) => field.onChange(event.target.checked)}
            onBlur={field.onBlur}
          />
        }
      />
      {!!(error ?? helperText) && <FormHelperText>{error ?? helperText}</FormHelperText>}
    </FormControl>
  )
}

export default ControlledCheckbox
