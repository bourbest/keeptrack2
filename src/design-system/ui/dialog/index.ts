// `DialogProvider` is intentionally NOT exported: apps mount the single
// `GlobalProvider` (which composes it internally) instead of wiring providers by hand.
export { default as DialogFooter, type DialogFooterProps } from './DialogFooter'
export { default as DialogContentSkeleton } from './DialogContentSkeleton'
export { useDialog } from './useDialog'
export { useFormDialog } from './useFormDialog'
export {
  useConfirmDialog,
  useConfirmDiscardDialog,
  useRequiredConfirmDialog,
} from './useConfirmDialog'
export { useSearchDialog } from './useSearchDialog'
export { useSelectDialog } from './useSelectDialog'
export { DIALOG_MODES } from './types'
export type {
  BaseDialogOptions,
  ConfirmDialogOptions,
  DialogConfirmContext,
  DialogContent,
  DialogContentContext,
  DialogContentContextBase,
  DialogHandle,
  DialogModeConfig,
  DialogModeName,
  DialogOptions,
  FormDialogConfirmContext,
  FormDialogContentContext,
  FormDialogHandle,
  FormDialogOptions,
  OpenInput,
  PerFormMode,
  SearchDialogHandle,
  SearchDialogItem,
  SearchDialogOptions,
  SelectDialogContentContext,
  SelectDialogHandle,
  SelectDialogOptions,
  SelectDialogOptionsMultiple,
  SelectDialogOptionsSingle,
  SelectDialogQueryResult,
  DefaultSelectFilters,
  SubmitOutcome,
} from './types'
