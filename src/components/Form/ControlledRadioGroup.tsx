import { FormControl, FormControlLabel, FormHelperText, FormLabel, Radio, RadioGroup } from '@mui/material'
import type { ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import type { SelectOption } from './ControlledSelect'
import { useFieldError } from './useFieldError'

export interface ControlledRadioGroupProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: ReactNode
  options: SelectOption[]
  required?: boolean
  helperText?: ReactNode
  disabled?: boolean
}

const ControlledRadioGroup = <T extends FieldValues>({
  control,
  name,
  label,
  options,
  required,
  helperText,
  disabled,
}: ControlledRadioGroupProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <FormControl component="fieldset" error={!!error} required={required} disabled={disabled ?? field.disabled}>
      <FormLabel component="legend">{label}</FormLabel>
      <RadioGroup name={field.name} value={field.value ?? ''} onChange={field.onChange}>
        {options.map((option, index) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            label={option.label}
            disabled={option.disabled}
            control={
              <Radio slotProps={{ input: { ref: index === 0 ? field.ref : undefined } }} onBlur={field.onBlur} />
            }
          />
        ))}
      </RadioGroup>
      {!!(error ?? helperText) && <FormHelperText>{error ?? helperText}</FormHelperText>}
    </FormControl>
  )
}

export default ControlledRadioGroup
