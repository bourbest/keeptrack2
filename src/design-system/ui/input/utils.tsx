import { ActionMenuItem } from '../components/ActionMenuItem'
import { DefaultNamespace, EnumKey, FlatNamespace, KeyPrefix } from '@ds/core/i18n'
import { type LucideIcon } from 'lucide-react'
import Icon from '../components/Icon'
import type { CircularProgressProps, TextFieldProps } from '@mui/material'
import { CircularProgress, InputAdornment, ToggleButton } from '@mui/material'
import { useMemo, type FormEventHandler, type ReactNode } from 'react'
import type { FieldArrayPath, FieldArrayPathValue, FieldValues } from 'react-hook-form'
import { FallbackNs, useTranslation } from 'react-i18next'
import { ICON_SIZE_FOR_CONTROL, inputControlSize, type ControlSize } from '../theme/controlSizes'

// Moved to @ds/core/utils so `yup.percent()` shares the exact same conversion.
// Re-exported here to keep the @ds/ui public API (`export * from './utils'`) unchanged.
export { decimalToPercent, percentToDecimal } from '@ds/core/utils'

/**
 * Prevents form submission event propagation
 * By default, form submission event bubbles up to the parent form and react hook form will submit the parent form
 * This is a problem when we have nested forms and we want to submit the nested form only
 * Exemple where it cause problem: When you have a form inside a dialog and this dialog is inside a form
 *
 * @param rhfHandleSubmit react-hook-form handleSubmit function
 * @returns form submit event handler
 */
export const stopPropagationSubmitHandler: (rhfHandleSubmit: FormEventHandler) => FormEventHandler =
  (rhfHandleSubmit) => (e) => {
    e.preventDefault()
    e.stopPropagation()
    rhfHandleSubmit(e)
  }

// This is a workaround for the issue in react-hook-form types for reusable array field components
// React hook form is currently working on solution for this issue
// Initial discussion found: https://github.com/orgs/react-hook-form/discussions/10176
// Solution in progress:
// - https://github.com/react-hook-form/react-hook-form/pull/12284
// See related discussion in the solution
export type FieldArrayPathByValue<TFieldValues extends FieldValues, TValue> = {
  [Key in FieldArrayPath<TFieldValues>]: FieldArrayPathValue<TFieldValues, Key> extends TValue[] ? Key : never
}[FieldArrayPath<TFieldValues>]

export const useTranslatedOptionEnum = <
  NS extends FlatNamespace = DefaultNamespace,
  KPrefix extends KeyPrefix<FallbackNs<NS>> = KeyPrefix<FallbackNs<NS>>,
  Key = string | number,
>(
  prefix: KPrefix,
  enumList: EnumKey<KPrefix, Key, NS>[],
  namespace?: NS,
) => {
  const { t } = useTranslation(namespace, { keyPrefix: prefix })
  return useMemo(
    () =>
      enumList.map((s) => (
        <ActionMenuItem key={s as string} value={s as string}>
          {t(s as never) as string}
        </ActionMenuItem>
      )),
    [enumList, t],
  )
}

export const useTranslatedToggleButtonOptionEnum = <
  NS extends FlatNamespace = DefaultNamespace,
  KPrefix extends KeyPrefix<FallbackNs<NS>> = KeyPrefix<FallbackNs<NS>>,
  Key = string | number,
>(
  prefix: KPrefix,
  enumList: EnumKey<KPrefix, Key, NS>[],
  namespace?: NS,
) => {
  const { t } = useTranslation(namespace, { keyPrefix: prefix })
  return useMemo(
    () =>
      enumList.map((s) => (
        <ToggleButton key={s as string} value={s as string}>
          {t(s as never) as string}
        </ToggleButton>
      )),
    [enumList, t],
  )
}

export const useNumberOptionEnum = (enumList: number[]) => {
  return useMemo(
    () =>
      enumList.map((s) => (
        <ActionMenuItem key={s} value={s}>
          {s}
        </ActionMenuItem>
      )),
    [enumList],
  )
}

export interface LoadingInputSlotPropsOptions {
  size?: CircularProgressProps['size']
  color?: CircularProgressProps['color']
}

/**
 * Pure helper that merges a loading spinner into an MUI input slotProps object.
 *
 * Key property: when `loading` is falsy, the input is returned unchanged so
 * framework-supplied adornments (DatePicker calendar button, dollar sign from
 * useDollarAdornment, etc.) are preserved. Setting `endAdornment` unconditionally
 * — which the old `LoadingEndAdornment` component did — overrides them.
 *
 * Safe to call inside render callbacks (e.g. Autocomplete's `renderInput`).
 */
export const mergeLoadingInputSlotProps = <T,>(
  input: T,
  loading: boolean | undefined,
  { size = 20, color = 'inherit' }: LoadingInputSlotPropsOptions = {},
): T => {
  if (!loading) return input
  const existingEndAdornment = (input as { endAdornment?: ReactNode } | undefined)?.endAdornment
  return {
    ...input,
    endAdornment: (
      <>
        <CircularProgress color={color} size={size} />
        {existingEndAdornment}
      </>
    ),
  } as T
}

/**
 * Memoized hook variant of {@link mergeLoadingInputSlotProps}. Call at the top
 * of a component when building slotProps. For usage inside render callbacks,
 * use the pure helper instead.
 */
export const useLoadingInputSlotProps = <T,>(
  input: T,
  loading: boolean | undefined,
  { size = 20, color = 'inherit' }: LoadingInputSlotPropsOptions = {},
): T => {
  return useMemo(
    () => mergeLoadingInputSlotProps(input, loading, { size, color }),
    [input, loading, size, color],
  )
}

// --- Icon adornments (startIcon / endIcon) ----------------------------------

/**
 * A field's `slotProps.input` with the raw `startAdornment`/`endAdornment` removed:
 * icons must go through the `startIcon`/`endIcon` props (which size the glyph to the
 * field), never a hand-built adornment. Drops the rarely-used function form of the
 * slot so a plain object type remains to omit from.
 */
type InputSlot = NonNullable<NonNullable<TextFieldProps['slotProps']>['input']>
export type FieldInputSlotProps = Omit<Exclude<InputSlot, (...args: never[]) => unknown>, 'startAdornment' | 'endAdornment'>

/** A field's `slotProps` with the `input` slot narrowed to {@link FieldInputSlotProps}. */
export type FieldSlotProps = Omit<NonNullable<TextFieldProps['slotProps']>, 'input'> & { input?: FieldInputSlotProps }

// Moved to `field-grid/fieldSpan` so the read-only `DataField` can take `span`
// without `components/` importing from `input/`. Re-exported here to keep the
// @ds/ui public API (`export * from './utils'`) unchanged.
export { withFieldSpan, type FieldLayoutProps } from '../field-grid/fieldSpan'

/** The `startIcon`/`endIcon` props shared by the text-style `Controlled*` fields. */
export interface IconFieldProps {
  /** Lucide icon before the value — pass the component (`Search`), not an element. The field sizes it. */
  startIcon?: LucideIcon
  /** Lucide icon after the value — pass the component (`Calendar`), not an element. The field sizes it. */
  endIcon?: LucideIcon
}

export interface IconAdornmentOptions extends IconFieldProps {
  /** The field's MUI `size`; the glyph is sized to fit it via the shared control-icon scale. */
  size?: ControlSize
}

/**
 * Pure helper that merges `startIcon`/`endIcon` (bare `LucideIcon`s) into an MUI input
 * slotProps object as size-matched adornments — the glyph size comes from the shared
 * `ICON_SIZE_FOR_CONTROL` scale keyed off the field `size`, so it can't drift.
 *
 * Composes with any adornment already present (loading spinner, `%`, framework
 * clear/chevron): the start icon is prepended, the end icon appended. Returns the
 * input unchanged when neither icon is set. Safe inside render callbacks (Autocomplete
 * `renderInput`); use {@link useIconAdornmentSlotProps} at the top of a component.
 */
export const mergeIconAdornmentSlotProps = <T,>(input: T, { startIcon, endIcon, size }: IconAdornmentOptions): T => {
  if (!startIcon && !endIcon) return input
  const iconSize = ICON_SIZE_FOR_CONTROL[inputControlSize(size)]
  const existing = input as { startAdornment?: ReactNode; endAdornment?: ReactNode } | undefined
  return {
    ...input,
    ...(startIcon && {
      startAdornment: (
        <>
          <InputAdornment position="start">
            <Icon icon={startIcon} size={iconSize} />
          </InputAdornment>
          {existing?.startAdornment}
        </>
      ),
    }),
    ...(endIcon && {
      endAdornment: (
        <>
          {existing?.endAdornment}
          <InputAdornment position="end">
            <Icon icon={endIcon} size={iconSize} />
          </InputAdornment>
        </>
      ),
    }),
  } as T
}

/** Memoized hook variant of {@link mergeIconAdornmentSlotProps}. */
export const useIconAdornmentSlotProps = <T,>(input: T, { startIcon, endIcon, size }: IconAdornmentOptions): T =>
  useMemo(
    () => mergeIconAdornmentSlotProps(input, { startIcon, endIcon, size }),
    [input, startIcon, endIcon, size],
  )

