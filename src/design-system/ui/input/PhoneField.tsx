import { TextField, TextFieldProps } from '@mui/material'
import { forwardRef, PropsWithoutRef } from 'react'
import { IMaskInput } from 'react-imask'
import { useLoadingInputSlotProps } from './utils'

interface CustomProps {
  onChange: (event: { target: { name: string; value: string } }) => void
  name: string
}

const PhoneInput = forwardRef<HTMLInputElement, CustomProps>(function PhoneInput(props, ref) {
  const { onChange, ...other } = props
  return (
    <IMaskInput
      {...other}
      mask="[1-]#00-000-0000"
      definitions={{
        '#': /[2-9]/,
      }}
      type="tel"
      inputMode="tel"
      inputRef={ref}
      unmask={true}
      onAccept={(value) => onChange({ target: { name: props.name, value } })}
      overwrite
    />
  )
})

export type PhoneFieldProps = { loading?: boolean } & TextFieldProps

const PhoneField = forwardRef<HTMLInputElement, PropsWithoutRef<PhoneFieldProps>>(function PhoneField(props, ref) {
  const { slotProps, loading, disabled, ...other } = props
  const input = useLoadingInputSlotProps(
    { ...slotProps?.input, inputComponent: PhoneInput as never },
    loading,
  )
  return (
    <TextField
      {...other}
      ref={ref}
      disabled={disabled || loading}
      slotProps={{ ...slotProps, input }}
    />
  )
})

export default PhoneField
