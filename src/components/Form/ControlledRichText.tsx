import { FormControl, FormHelperText, FormLabel, Skeleton } from '@mui/material'
import { lazy, Suspense, useId, type ReactNode } from 'react'
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useFieldError } from './useFieldError'

const RichTextEditor = lazy(() => import('./RichTextEditor'))

/** The toolbar's height, kept by the loading placeholder. */
const TOOLBAR_HEIGHT = 39

export interface ControlledRichTextProps<T extends FieldValues> {
  control: Control<T>
  /** HTML; `''` when the text is empty. */
  name: FieldPath<T>
  label: string
  required?: boolean
  /** Pixels of the editing area. Defaults to 300. */
  minHeight?: number
  helperText?: ReactNode
  disabled?: boolean
}

const ControlledRichText = <T extends FieldValues>({
  control,
  name,
  label,
  required,
  minHeight = 300,
  helperText,
  disabled,
}: ControlledRichTextProps<T>) => {
  const { field, fieldState } = useController({ control, name })
  const error = useFieldError(fieldState.error)
  const isDisabled = disabled ?? field.disabled
  const helperId = useId()
  const helper = error ?? helperText

  return (
    <FormControl error={!!error} required={required} disabled={isDisabled}>
      <FormLabel sx={{ mb: 0.5 }}>{label}</FormLabel>
      <Suspense fallback={<Skeleton variant="rounded" height={minHeight + TOOLBAR_HEIGHT} />}>
        <RichTextEditor
          value={field.value ?? ''}
          onChange={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
          label={label}
          disabled={isDisabled}
          invalid={!!error}
          describedBy={helper ? helperId : undefined}
          minHeight={minHeight}
        />
      </Suspense>
      {!!helper && <FormHelperText id={helperId}>{helper}</FormHelperText>}
    </FormControl>
  )
}

export default ControlledRichText
