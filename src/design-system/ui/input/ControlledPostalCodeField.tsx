import { TextFieldProps } from '@mui/material'
import { useCallback, useMemo } from 'react'
import { Control, ControllerRenderProps, FieldPath, FieldValues, useController } from 'react-hook-form'
import { useFormLiveTrigger } from '../components/Form/FormContainerProvider'
import { FILTER_DEBOUNCE_MS } from '../components/Form/types'
import PostalCodeField from './PostalCodeField'
import { useDebouncedCommit } from './useDebouncedCommit'
import {
  useIconAdornmentSlotProps,
  withFieldSpan,
  type FieldLayoutProps,
  type FieldSlotProps,
  type IconFieldProps,
} from './utils'
import { useFieldLabel } from './useFieldLabel'
import { useScrollIntoViewOnError } from './useScrollIntoViewOnError'

export type ControlledPostalCodeFieldProps<TFieldValues extends FieldValues, TName extends FieldPath<TFieldValues>> = {
  control: Control<TFieldValues>
  name: TName
  onChange?: (value: string | null) => void
  disabled?: boolean
  loading?: boolean
} & IconFieldProps &
  FieldLayoutProps &
  Omit<TextFieldProps, keyof ControllerRenderProps<TFieldValues, TName> | 'error' | 'type' | 'slotProps'> & {
    slotProps?: FieldSlotProps
  }

const ControlledPostalCodeField = <
  TName extends FieldPath<TFieldValues>,
  TFieldValues extends FieldValues = FieldValues,
>({
  name,
  control,
  helperText,
  disabled: pDisabled,
  loading,
  onChange: pOnChange,
  slotProps: pSlotProps,
  label: pLabel,
  required: pRequired,
  startIcon,
  endIcon,
  span,
  ...props
}: ControlledPostalCodeFieldProps<TFieldValues, TName>) => {
  const {
    field: { disabled, value, onChange, ref: fieldRef, ...field },
    fieldState: { invalid, error },
    formState: { submitCount },
  } = useController({ name, control })

  const ref = useScrollIntoViewOnError(invalid, fieldRef, submitCount)

  const { label, required } = useFieldLabel(name, pLabel, pRequired)

  // Inside a change-triggered live form (`filters`) the write to form state is
  // auto-debounced. Every other context commits immediately.
  const debounceTime = useFormLiveTrigger() === 'change' ? FILTER_DEBOUNCE_MS : 0
  const commit = useCallback(
    (value: string | null) => {
      onChange(value)
      pOnChange?.(value)
    },
    [onChange, pOnChange],
  )
  const [displayValue, debouncedCommit] = useDebouncedCommit<string | null>(value, commit, debounceTime)
  const handleChange: TextFieldProps['onChange'] = (e) => debouncedCommit(e.target.value || null)

  const input = useIconAdornmentSlotProps(pSlotProps?.input, { startIcon, endIcon, size: props.size })
  const slotProps = useMemo<TextFieldProps['slotProps']>(
    () => ({ ...pSlotProps, input, htmlInput: { ...pSlotProps?.htmlInput, 'aria-required': required || undefined } }),
    [pSlotProps, input, required],
  )

  return (
    <PostalCodeField
      {...props}
      {...field}
      ref={ref}
      label={label}
      value={displayValue ?? ''}
      onChange={handleChange}
      error={invalid}
      disabled={pDisabled || disabled || loading}
      loading={loading}
      helperText={error?.message ?? helperText}
      slotProps={slotProps}
      sx={withFieldSpan(span, props.sx)}
    />
  )
}

export default ControlledPostalCodeField
