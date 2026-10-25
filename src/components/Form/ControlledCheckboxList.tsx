import { Checkbox, FormControl, FormControlLabel, FormGroup, FormHelperText, FormLabel } from '@mui/material'
import type { ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import type { SelectOption } from './ControlledSelect'
import { useFieldError } from './useFieldError'

export interface ControlledCheckboxListProps<T extends FieldValues> {
  control: Control<T>
  /** A list of the checked options' values. */
  name: FieldPath<T>
  label: ReactNode
  options: SelectOption[]
  required?: boolean
  helperText?: ReactNode
  disabled?: boolean
}

const ControlledCheckboxList = <T extends FieldValues>({
  control,
  name,
  label,
  options,
  required,
  helperText,
  disabled,
}: ControlledCheckboxListProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)
  const checked = (field.value ?? []) as string[]

  const toggle = (value: string) =>
    field.onChange(checked.includes(value) ? checked.filter((v) => v !== value) : [...checked, value])

  return (
    <FormControl component="fieldset" error={!!error} required={required} disabled={disabled ?? field.disabled}>
      <FormLabel component="legend">{label}</FormLabel>
      <FormGroup>
        {options.map((option, index) => (
          <FormControlLabel
            key={option.value}
            label={option.label}
            disabled={option.disabled}
            control={
              <Checkbox
                slotProps={{ input: { ref: index === 0 ? field.ref : undefined } }}
                checked={checked.includes(String(option.value))}
                onChange={() => toggle(String(option.value))}
                onBlur={field.onBlur}
              />
            }
          />
        ))}
      </FormGroup>
      {!!(error ?? helperText) && <FormHelperText>{error ?? helperText}</FormHelperText>}
    </FormControl>
  )
}

export default ControlledCheckboxList
