import type { SxProps, Theme } from '@mui/material'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import type { FieldRef } from '@mui/x-date-pickers/models'
import { isDateOnly, toDateOnly, toLocalDate, type DateOnly } from '@src/types/date-only'
import { isValid } from 'date-fns'
import { useRef, useState, type ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

export interface ControlledDateFieldProps<T extends FieldValues> {
  control: Control<T>
  /** A `DateOnly`, `null` when empty. */
  name: FieldPath<T>
  label?: ReactNode
  helperText?: ReactNode
  required?: boolean
  disabled?: boolean
  fullWidth?: boolean
  sx?: SxProps<Theme>
  min?: DateOnly | null
  max?: DateOnly | null
}

/**
 * MUI X's date picker on a `DateOnly`. An impossible date (`2026-02-31`) stays in the form as its invalid `Date`, so the
 * schema's type check rejects it. So does a partial date on blur: the picker keeps it to itself (`null`, no callback).
 */
const ControlledDateField = <T extends FieldValues>({
  control,
  name,
  label,
  helperText,
  required,
  disabled,
  fullWidth,
  sx,
  min,
  max,
}: ControlledDateFieldProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)
  const value: unknown = field.value
  const fieldRef = useRef<FieldRef<Date | null>>(null)
  // The form holds an invalid `Date` the picker must not see: it would clear the typed sections.
  const [partial, setPartial] = useState(false)

  const handleBlur = () => {
    const sections = fieldRef.current?.getSections() ?? []
    const filled = sections.filter((section) => section.value !== '').length
    const isPartial = filled > 0 && filled < sections.length
    if (isPartial && value == null) field.onChange(new Date(NaN))
    else if (!isPartial && partial) field.onChange(null)
    setPartial(isPartial && (partial || value == null))
    field.onBlur()
  }

  return (
    <DatePicker
      name={field.name}
      label={label}
      // date-fns' `frCA` short date is `yy-MM-dd`: ISO in both languages.
      format="yyyy-MM-dd"
      value={isDateOnly(value) ? toLocalDate(value) : value instanceof Date && !partial ? value : null}
      onChange={(date) => {
        setPartial(false)
        field.onChange(date && isValid(date) ? toDateOnly(date) : date)
      }}
      // A bound watched from another date field may hold that field's invalid `Date` while it is being typed.
      minDate={isDateOnly(min) ? toLocalDate(min) : undefined}
      maxDate={isDateOnly(max) ? toLocalDate(max) : undefined}
      disabled={disabled ?? field.disabled}
      sx={sx}
      slotProps={{
        // react-hook-form focuses the first field in error through `focus()`.
        field: {
          fieldRef: (ref) => {
            fieldRef.current = ref
            field.ref(ref && { focus: () => ref.focusField(0) })
          },
        },
        textField: {
          required,
          fullWidth,
          onBlur: handleBlur,
          // `undefined` leaves the picker's own error (bounds, partial date on blur).
          error: error ? true : undefined,
          helperText: error ?? helperText,
        },
      }}
    />
  )
}

export default ControlledDateField
