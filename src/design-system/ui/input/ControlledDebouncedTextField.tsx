import type { TextFieldProps } from '@mui/material'
import { IconButton, InputAdornment, TextField } from '@mui/material'
import { X } from 'lucide-react'
import { useMemo, type ReactElement, type ReactNode } from 'react'
import type { Control, ControllerRenderProps, FieldPath, FieldValues } from 'react-hook-form'
import { useController } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { ICON_SIZE_FOR_CONTROL, inputControlSize } from '../theme/controlSizes'
import { useDebouncedTextInput } from './useDebouncedTextInput'
import { useFieldLabel } from './useFieldLabel'
import { useScrollIntoViewOnError } from './useScrollIntoViewOnError'
import {
  useIconAdornmentSlotProps,
  useLoadingInputSlotProps,
  withFieldSpan,
  type FieldLayoutProps,
  type FieldSlotProps,
  type IconFieldProps,
} from './utils'

export type ControlledDebouncedTextFieldProps<
  TFieldValues extends FieldValues,
  TName extends FieldPath<TFieldValues>,
> = {
  control: Control<TFieldValues>
  name: TName
  onChange?: (value: string | null) => void
  disabled?: boolean
  loading?: boolean
  /** Delay in ms before the value reaches form state and `onChange` fires. `0` writes immediately. Defaults to 300. */
  debounceTime?: number
} & IconFieldProps &
  FieldLayoutProps &
  Omit<TextFieldProps, keyof ControllerRenderProps<TFieldValues, TName> | 'error' | 'slotProps' | 'defaultValue'> & {
    slotProps?: FieldSlotProps
  }

/**
 * A react-hook-form–bound text field that is **controlled, debounced, and
 * resettable**. Each keystroke updates a local echo instantly, but the value only
 * reaches form state (and fires `onChange`) after `debounceTime` — ideal for
 * search / filter boxes that drive queries. A trailing clear (`×`) button appears
 * once there's text and resets the field immediately.
 *
 * Being controlled (`value`, not `defaultValue`) is the point: pushing a new value
 * in from the outside — `reset`, `setValue`, back button, the clear button — is
 * reflected in the input and cancels any pending debounced write. This is what the
 * (deprecated) `UncontrolledTextFieldDebounced` could not do.
 *
 * Bind it like any `Controlled*` field via `control` + `name`; a blank field is
 * stored as `null` (matching `ControlledTextField`). It is the base for
 * `ControlledSearchField`.
 *
 * This is the **explicit** debounce: it always debounces by its own `debounceTime`
 * and does not consult the form mode, so it behaves the same inside or outside a
 * `filters` form (and in a plain `useForm`). Reach for it when you want a specific
 * debounce (e.g. `0` for instant in-memory filtering); a plain `ControlledTextField`
 * inside a `filters` form already auto-debounces without it.
 */
const ControlledDebouncedTextField = <
  TName extends FieldPath<TFieldValues>,
  TFieldValues extends FieldValues = FieldValues,
>({
  name,
  control,
  helperText,
  disabled: pDisabled,
  loading,
  slotProps: pSlotProps,
  debounceTime = 300,
  onChange: pOnChange,
  label: pLabel,
  required: pRequired,
  startIcon,
  endIcon,
  span,
  ...props
}: ControlledDebouncedTextFieldProps<TFieldValues, TName>): ReactElement => {
  const { t } = useTranslation('global')
  const {
    field: { value, onChange: rhfOnChange, disabled, ref: fieldRef, ...field },
    fieldState: { invalid, error },
    formState: { submitCount },
  } = useController({ name, control })

  // Scroll ref on the root (scroll the whole field into view on error); the RHF
  // `field.ref` goes on the input via `inputRef` so `setFocus(name)` lands on it.
  const scrollRef = useScrollIntoViewOnError(invalid, undefined, submitCount)
  const { label, required } = useFieldLabel(name, pLabel, pRequired)

  const isDisabled = pDisabled || disabled || loading

  // The controlled + debounced + resettable text mechanism (local echo, deferred
  // write, external-value sync). Explicit `debounceTime` — this field never reads
  // the form mode. `commit` writes immediately for the clear button.
  const { value: local, handleChange, commit } = useDebouncedTextInput({
    value,
    onChange: rhfOnChange,
    extraOnChange: pOnChange,
    debounceTime,
  })

  const iconInput = useIconAdornmentSlotProps(pSlotProps?.input, { startIcon, endIcon, size: props.size })
  const loadingInput = useLoadingInputSlotProps(iconInput, loading)
  const showClear = !!local && !isDisabled

  const input = useMemo(() => {
    if (!showClear) return loadingInput
    const existingEnd = (loadingInput as { endAdornment?: ReactNode } | undefined)?.endAdornment
    return {
      ...loadingInput,
      endAdornment: (
        <>
          <InputAdornment position="end">
            <IconButton
              edge="end"
              size={inputControlSize(props.size)}
              aria-label={t('field.clear')}
              onClick={() => commit(null)} // clearing is immediate, never debounced
            >
              <Icon icon={X} size={ICON_SIZE_FOR_CONTROL[inputControlSize(props.size)]} />
            </IconButton>
          </InputAdornment>
          {existingEnd}
        </>
      ),
    }
  }, [loadingInput, showClear, props.size, t, commit])

  const slotProps = useMemo<TextFieldProps['slotProps']>(
    () => ({ ...pSlotProps, input, htmlInput: { ...pSlotProps?.htmlInput, 'aria-required': required || undefined } }),
    [pSlotProps, input, required],
  )

  return (
    <TextField
      {...props}
      {...field}
      ref={scrollRef}
      inputRef={fieldRef}
      label={label}
      error={invalid}
      disabled={isDisabled}
      helperText={error?.message ?? helperText}
      slotProps={slotProps}
      sx={withFieldSpan(span, props.sx)}
      value={local}
      onChange={(e) => handleChange(e.target.value)}
    />
  )
}

export default ControlledDebouncedTextField
