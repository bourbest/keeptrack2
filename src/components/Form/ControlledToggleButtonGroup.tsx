import { FormControl, FormHelperText, FormLabel, ToggleButton, ToggleButtonGroup } from '@mui/material'
import type { ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import type { SelectOption } from './ControlledSelect'
import { useFieldError } from './useFieldError'

export interface ControlledToggleButtonGroupProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: ReactNode
  options: SelectOption[]
  helperText?: ReactNode
  disabled?: boolean
}

/** A choice among a few options, always one selected: clicking the selected button keeps it. */
const ControlledToggleButtonGroup = <T extends FieldValues>({
  control,
  name,
  label,
  options,
  helperText,
  disabled,
}: ControlledToggleButtonGroupProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)

  return (
    <FormControl component="fieldset" error={!!error} disabled={disabled ?? field.disabled}>
      <FormLabel component="legend" sx={{ mb: 0.5 }}>
        {label}
      </FormLabel>
      <ToggleButtonGroup
        exclusive
        size="small"
        color="primary"
        value={field.value ?? null}
        onChange={(_event, value: unknown) => value !== null && field.onChange(value)}
        onBlur={field.onBlur}
        disabled={disabled ?? field.disabled}
      >
        {options.map((option, index) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            ref={index === 0 ? field.ref : undefined}
          >
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {!!(error ?? helperText) && <FormHelperText>{error ?? helperText}</FormHelperText>}
    </FormControl>
  )
}

export default ControlledToggleButtonGroup
