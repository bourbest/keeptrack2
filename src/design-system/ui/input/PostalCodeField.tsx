import { TextField, TextFieldProps } from '@mui/material'
import { forwardRef, PropsWithoutRef } from 'react'
import { IMaskInput } from 'react-imask'
import { useLoadingInputSlotProps } from './utils'

interface CustomProps {
  onChange: (event: { target: { name: string; value: string } }) => void
  name: string
}

const PostalCodeInput = forwardRef<HTMLInputElement, CustomProps>(function PostalCodeInput(props, ref) {
  const { onChange, ...other } = props
  return (
    <IMaskInput
      {...other}
      mask="a0a 0a0"
      prepare={(value) => value.toUpperCase()}
      inputRef={ref}
      onAccept={(value) => onChange({ target: { name: props.name, value } })}
      overwrite
    />
  )
})

export type PostalCodeFieldProps = { loading?: boolean } & TextFieldProps

const PostalCodeField = forwardRef<HTMLInputElement, PropsWithoutRef<PostalCodeFieldProps>>(
  function PostalCodeField(props, ref) {
    const { slotProps, loading, disabled, ...other } = props
    const input = useLoadingInputSlotProps(
      { ...slotProps?.input, inputComponent: PostalCodeInput as never },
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
  },
)

export default PostalCodeField
