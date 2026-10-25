import { ActionMenuItem } from '../components/ActionMenuItem'
import { TextField, TextFieldProps } from '@mui/material'
import { ReactElement, useMemo, type JSX } from 'react'
import { Control, ControllerRenderProps, FieldPath, FieldValues, useController } from 'react-hook-form'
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

export type ControlledSelectProps<TFieldValues extends FieldValues, TName extends FieldPath<TFieldValues>> = {
  control: Control<TFieldValues>
  name: TName
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange?: (value: any) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parseValue?: (value: string | null) => any
  options?: JSX.Element[]
  emptyOptionLabel?: string
  emptyOptionValue?: string
  disableEmptyOption?: boolean
  multiple?: boolean
  disabled?: boolean
  loading?: boolean
} & Pick<IconFieldProps, 'startIcon'> &
  FieldLayoutProps &
  Omit<TextFieldProps, keyof ControllerRenderProps<TFieldValues, TName> | 'error' | 'select' | 'slotProps'> & {
    slotProps?: FieldSlotProps
  }

const ControlledSelect = <
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  onChange: pOnChange,
  parseValue,
  options: pOptions = [],
  emptyOptionLabel,
  emptyOptionValue = '',
  disableEmptyOption = false,
  multiple,
  disabled: pDisabled,
  loading,
  children,
  helperText,
  slotProps: pSlotProps,
  label: pLabel,
  required: pRequired,
  startIcon,
  span,
  ...props
}: ControlledSelectProps<TFieldValues, TName>): ReactElement => {
  const {
    field: { value, onChange, disabled, ref: fieldRef, ...field },
    fieldState: { invalid, error },
    formState: { submitCount },
  } = useController({ name, control })

  const ref = useScrollIntoViewOnError(invalid, fieldRef, submitCount)

  const { label, required } = useFieldLabel(name, pLabel, pRequired)

  const handleChange: TextFieldProps['onChange'] = (e) => {
    const value = e.target.value !== '' ? e.target.value : null
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const parsedValue = parseValue ? parseValue(value) : value
    onChange(parsedValue)
    pOnChange?.(parsedValue)
  }

  const iconInput = useIconAdornmentSlotProps(pSlotProps?.input, { startIcon, size: props.size })
  const input = useLoadingInputSlotProps(iconInput, loading)
  const slotProps = useMemo<TextFieldProps['slotProps']>(
    () => ({
      ...pSlotProps,
      select: { ...pSlotProps?.select, multiple },
      input,
      htmlInput: { ...pSlotProps?.htmlInput, 'aria-required': required || undefined },
    }),
    [multiple, pSlotProps, input, required],
  )

  const options = useMemo(
    () => [
      <ActionMenuItem key="" value={emptyOptionValue} style={{ display: disableEmptyOption ? 'none' : 'block' }}>
        {emptyOptionLabel ?? <span style={{ visibility: 'hidden' }}>empty</span>}
      </ActionMenuItem>,
      ...pOptions,
    ],
    [disableEmptyOption, emptyOptionLabel, emptyOptionValue, pOptions],
  )

  return (
    <TextField
      {...props}
      {...field}
      ref={ref}
      label={label}
      select
      value={value ?? ''}
      onChange={handleChange}
      error={invalid}
      disabled={pDisabled || disabled || loading}
      helperText={error?.message ?? helperText}
      slotProps={slotProps}
      sx={withFieldSpan(span, props.sx)}
    >
      {options}
      {children}
    </TextField>
  )
}

export default ControlledSelect
