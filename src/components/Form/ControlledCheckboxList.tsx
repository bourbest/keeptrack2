import {
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  FormLabel,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import type { ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import type { SelectOption } from './ControlledSelect'
import { useFieldError } from './useFieldError'

export interface CheckboxOption extends SelectOption {
  /** Under the label, as secondary text. */
  description?: string
  /** Disables the option, with why in a tooltip. */
  disabledReason?: string
}

export interface ControlledCheckboxListProps<T extends FieldValues> {
  control: Control<T>
  /** A list of the checked options' values. */
  name: FieldPath<T>
  label: ReactNode
  options: CheckboxOption[]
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
      <FormGroup sx={{ gap: options.some((option) => option.description) ? 1 : 0 }}>
        {options.map((option, index) => {
          const item = (
            <FormControlLabel
              key={option.value}
              label={
                option.description ? (
                  <Stack>
                    <Typography>{option.label}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {option.description}
                    </Typography>
                  </Stack>
                ) : (
                  option.label
                )
              }
              disabled={option.disabled || !!option.disabledReason}
              sx={option.description ? { alignItems: 'flex-start' } : undefined}
              control={
                <Checkbox
                  slotProps={{ input: { ref: index === 0 ? field.ref : undefined } }}
                  checked={checked.includes(String(option.value))}
                  onChange={() => toggle(String(option.value))}
                  onBlur={field.onBlur}
                  sx={option.description ? { mt: -0.75 } : undefined}
                />
              }
            />
          )
          return option.disabledReason ? (
            // `describeChild`: the reason describes the option; as its label, it would replace the option's name.
            <Tooltip key={option.value} title={option.disabledReason} placement="bottom-start" describeChild>
              {item}
            </Tooltip>
          ) : (
            item
          )
        })}
      </FormGroup>
      {!!(error ?? helperText) && <FormHelperText>{error ?? helperText}</FormHelperText>}
    </FormControl>
  )
}

export default ControlledCheckboxList
