import {
  Box,
  Checkbox,
  CircularProgress,
  Dialog,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Radio,
  type DialogProps,
} from '@mui/material'
import { useMemo, useState } from 'react'
import { useForm, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { useListNavigation } from '../components/useListNavigation'
import { AnyError, ErrorOutcome, ErrorOverrides } from '../error'
import ControlledSearchField from '../input/ControlledSearchField'
import { Caption } from '../typography'
import DialogBand from './DialogBand'
import DialogFooter from './DialogFooter'
import DialogHeader from './DialogHeader'
import DialogScrollRegion, { scrollingPaperSx } from './DialogScrollRegion'
import { SelectDialogContentContext, SelectDialogInternalConfig, SubmitOutcome } from './types'

interface DialogSelectBodyProps {
  /** MUI `<Dialog open>` — driven by the lifecycle (false animates out). */
  open: boolean
  /** The open-time `preselected` value (item / item[] / undefined). */
  preselected: unknown
  fullWidth?: boolean
  maxWidth?: DialogProps['maxWidth']
  /** The host-uniform select config (snapshotted at the host's render). */
  config: SelectDialogInternalConfig
  /** Per-call error overrides for an `onConfirm` throw. */
  onError?: ErrorOverrides
  /** True while a confirm (`onConfirm`) promise is in flight. */
  confirming: boolean
  /** The last `onConfirm` error, surfaced above the list. */
  error: AnyError
  /** Run the confirm action through the busy/error/close machinery. */
  run: (action: () => SubmitOutcome<unknown>) => void
  /** Close + resolve the opener with the selection (or `null`). */
  close: (result?: unknown) => void
  /** Re-read the latest config at confirm time (host doesn't re-render on consumer renders). */
  latestConfig: () => SelectDialogInternalConfig
  /** Backdrop / Escape dismissal — wired to the lifecycle's `dismiss`. */
  onDismiss: () => void
  /** Dialog transition `onExited` — wired to the lifecycle's `handleExited`. */
  onExited: () => void
}

// Seed the selection from the open-time `preselected` value: an array for
// multi-select, a single item (wrapped) for single, empty when omitted.
const seedSelection = (preselected: unknown, multiple: boolean): unknown[] => {
  if (multiple)
    return Array.isArray(preselected)
      ? [...(preselected as unknown[])]
      : preselected != null
        ? [preselected]
        : []
  return preselected != null ? [preselected] : []
}

/**
 * The 'select' dialog variant's body: a filter form (a single search field by
 * default, or a custom multi-input form) over a backend-driven, selectable list,
 * with a confirm/cancel footer. Owns the transient filter + selection state (the
 * host stays non-generic and free of select-only hooks). Selected *items* are
 * kept (not just ids), so a selection survives filter changes even when the row
 * scrolls out of the current results.
 */
const DialogSelectBody = ({
  open,
  preselected,
  fullWidth,
  maxWidth,
  config,
  onError,
  confirming,
  error,
  run,
  close,
  latestConfig,
  onDismiss,
  onExited,
}: DialogSelectBodyProps) => {
  const { t } = useTranslation('global')
  const { multiple, getOptionId, getOptionLabel, getOptionSecondary, getOptionIcon } = config

  const [selected, setSelected] = useState<unknown[]>(() => seedSelection(preselected, multiple))

  // The filter form: the schema's declared defaults, or the built-in `{ search }`.
  // No resolver — filters need no validation gate (see FormSchema docs). Debounce
  // is delegated to the search input, matching DataGridPage.
  const defaultValues = useMemo(
    () => (config.schema ? (config.schema.getDefault() as FieldValues) : { search: null }),
    [config.schema],
  )
  const form = useForm<FieldValues>({ defaultValues })

  // `watch()` re-renders on any filter change; the search field debounces its own
  // value into form state at `config.debounceTime`, so the query fires at the
  // input's cadence, not per key.
  const filters = form.watch()
  const { data, isLoading, isError } = config.useData(filters)
  const items = data ?? []

  // Identity for selection tracking: by id when provided, else by object
  // reference (add-only pickers with no `getOptionId` — stable within a page).
  const idOf = (item: unknown): unknown => (getOptionId ? getOptionId(item) : item)

  const isSelected = (item: unknown) => selected.some((s) => idOf(s) === idOf(item))

  const toggle = (item: unknown) => {
    if (!multiple) {
      setSelected([item])
      return
    }
    setSelected((prev) =>
      prev.some((s) => idOf(s) === idOf(item))
        ? prev.filter((s) => idOf(s) !== idOf(item))
        : [...prev, item],
    )
  }

  // Arrow movement over the results, with the active row as the list's single
  // tab stop. Enter is left to the row itself — `ListItemButton` is a button and
  // fires its own `onClick`, so the hook's Enter handling stands down.
  const nav = useListNavigation({ count: items.length })

  const ctx: SelectDialogContentContext<FieldValues> = { form, confirming, error }

  const handleConfirm = () => {
    const cfg = latestConfig()
    const selection = cfg.multiple ? selected : selected[0]
    if (!cfg.onConfirm) {
      close(selection)
      return
    }
    const onConfirm = cfg.onConfirm
    // `run` closes with the action's return value — resolve with the selection
    // unless `onConfirm` vetoes (`false`) or throws (captured, stays open).
    run(async () => ((await onConfirm(selection, ctx)) === false ? false : selection))
  }

  const showLoading = isLoading && items.length === 0
  const showError = !isLoading && !!isError
  const showEmpty = !isLoading && !isError && items.length === 0

  return (
    <Dialog
      open={open}
      onClose={onDismiss}
      fullWidth={fullWidth}
      maxWidth={maxWidth}
      slotProps={{
        paper: { sx: scrollingPaperSx },
        transition: {
          onExited,
          // Focus the built-in search field once the open animation finishes.
          onEntered: () => {
            if (!config.filters) form.setFocus('search')
          },
        },
      }}
    >
      <DialogHeader title={config.title} />

      {/* The filter band: the search field (or a custom filter form) plus any
          confirm error. The selectable list is the edge-to-edge region below. */}
      <DialogBand>
        {config.filters ? (
          config.filters(ctx)
        ) : (
          <ControlledSearchField
            control={form.control}
            name="search"
            fullWidth
            placeholder={config.searchPlaceholder}
            debounceTime={config.debounceTime}
          />
        )}

        {error && <ErrorOutcome error={error} overrides={onError} host="dialog" />}
      </DialogBand>

      <DialogScrollRegion>
        {showLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={40} />
          </Box>
        )}

        {showError && (
          <Box sx={{ p: 2 }}>
            <Caption>{t('selectDialog.loadError')}</Caption>
          </Box>
        )}

        {showEmpty && (
          <Box sx={{ p: 2 }}>
            <Caption>{t('selectDialog.noResults')}</Caption>
          </Box>
        )}

        {!showLoading && !showError && items.length > 0 && (
          <List dense onKeyDown={nav.onKeyDown}>
            {items.map((item, index) => {
              const sel = isSelected(item)
              const OptionIcon = getOptionIcon?.(item)
              return (
                <ListItemButton
                  key={getOptionId ? getOptionId(item) : index}
                  {...nav.getItemProps(index)}
                  selected={sel}
                  onClick={() => toggle(item)}
                >
                  <ListItemIcon sx={{ minWidth: 0, mr: 1 }}>
                    {multiple ? (
                      <Checkbox edge="start" checked={sel} tabIndex={-1} disableRipple />
                    ) : (
                      <Radio edge="start" checked={sel} tabIndex={-1} disableRipple />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      OptionIcon ? (
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                          <Icon icon={OptionIcon} size="sm" />
                          {getOptionLabel(item)}
                        </Box>
                      ) : (
                        getOptionLabel(item)
                      )
                    }
                    secondary={getOptionSecondary?.(item)}
                  />
                </ListItemButton>
              )
            })}
          </List>
        )}
      </DialogScrollRegion>

      <DialogFooter
        additionalActions={
          multiple && selected.length > 0 ? (
            <Caption>{t('selectDialog.selectedCount', { count: selected.length })}</Caption>
          ) : undefined
        }
        cancelLabel={config.cancelLabel}
        onCancel={() => close(null)}
        cancelDisabled={confirming}
        confirmLabel={config.confirmLabel}
        confirmLoading={confirming}
        confirmDisabled={confirming || selected.length === 0}
        onConfirm={handleConfirm}
      />
    </Dialog>
  )
}

export default DialogSelectBody
