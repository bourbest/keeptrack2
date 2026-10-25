import type { TextFieldProps } from '@mui/material'
import { TextField } from '@mui/material'
import { ReactElement, useMemo } from 'react'
import type { Control, ControllerRenderProps, FieldPath, FieldValues } from 'react-hook-form'
import { useController } from 'react-hook-form'
import { useFormLiveTrigger } from '../components/Form/FormContainerProvider'
import { FILTER_DEBOUNCE_MS } from '../components/Form/types'
import { useDebouncedTextInput } from './useDebouncedTextInput'
import {
  useIconAdornmentSlotProps,
  useLoadingInputSlotProps,
  withFieldSpan,
  type FieldLayoutProps,
  type FieldSlotProps,
  type IconFieldProps,
} from './utils'
import { useFieldLabel } from './useFieldLabel'
import { useScrollIntoViewOnError } from './useScrollIntoViewOnError'

export type ControlledTextFieldProps<TFieldValues extends FieldValues, TName extends FieldPath<TFieldValues>> = {
  control: Control<TFieldValues>
  name: TName
  onChange?: (value: string | null) => void
  disabled?: boolean
  loading?: boolean
} & IconFieldProps &
  FieldLayoutProps &
  Omit<TextFieldProps, keyof ControllerRenderProps<TFieldValues, TName> | 'error' | 'slotProps'> & {
    slotProps?: FieldSlotProps
  }

const ControlledTextField = <TName extends FieldPath<TFieldValues>, TFieldValues extends FieldValues = FieldValues>({
  name,
  control,
  helperText,
  disabled: pDisabled,
  loading,
  slotProps: pSlotProps,
  onChange: pOnChange,
  label: pLabel,
  required: pRequired,
  startIcon,
  endIcon,
  span,
  ...props
}: ControlledTextFieldProps<TFieldValues, TName>): ReactElement => {
  const {
    field: { value, onChange, disabled, ref: fieldRef, ...field },
    fieldState: { invalid, error },
    formState: { submitCount },
  } = useController({ name, control })

  const ref = useScrollIntoViewOnError(invalid, fieldRef, submitCount)

  // Tag optional fields with `(optional)` and set aria-required from the schema; an
  // explicit prop wins. We don't pass `required` to MUI (no `*`); aria goes on the input.
  const { label, required } = useFieldLabel(name, pLabel, pRequired)

  // In a change-triggered live form (`filters`) the write to form state is
  // auto-debounced so typing doesn't fire a query per keystroke; every other
  // context commits immediately. A field that needs an explicit/instant debounce
  // instead uses `ControlledDebouncedTextField`. The hook keeps a local echo so
  // both paths render the same way.
  const debounceTime = useFormLiveTrigger() === 'change' ? FILTER_DEBOUNCE_MS : 0
  const { value: localValue, handleChange } = useDebouncedTextInput({
    value,
    onChange,
    extraOnChange: pOnChange,
    debounceTime,
  })

  const iconInput = useIconAdornmentSlotProps(pSlotProps?.input, { startIcon, endIcon, size: props.size })
  const input = useLoadingInputSlotProps(iconInput, loading)
  const slotProps = useMemo<TextFieldProps['slotProps']>(
    () => ({ ...pSlotProps, input, htmlInput: { ...pSlotProps?.htmlInput, 'aria-required': required || undefined } }),
    [pSlotProps, input, required],
  )

  return (
    <TextField
      {...props}
      {...field}
      ref={ref}
      label={label}
      error={invalid}
      disabled={pDisabled || disabled || loading}
      helperText={error?.message ?? helperText}
      slotProps={slotProps}
      sx={withFieldSpan(span, props.sx)}
      value={localValue}
      onChange={(e) => handleChange(e.target.value)}
    />
  )
}

export default ControlledTextField
