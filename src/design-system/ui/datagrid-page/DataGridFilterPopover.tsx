import { Box, Divider, IconButton, Popover, Stack, styled } from '@mui/material'
import { X } from 'lucide-react'
import { type ReactNode } from 'react'
import { type DefaultValues, type FieldValues } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ActionButton } from '../button'
import FormContainer from '../components/Form/FormContainer'
import Icon from '../components/Icon'
import type { FormDialogContentContext } from '../dialog'
import type { FiltersUpdater } from '../filters'
import { SectionTitle } from '../typography'
import type { DataGridPageFilterForm } from './types'

// The docked panel: its paper sits a small gap below the Filters button, at a
// fixed, viewport-capped width.
const DockedPopover = styled(Popover)(({ theme }) => ({
  '& .MuiPopover-paper': {
    marginTop: theme.spacing(1),
    width: 440,
    maxWidth: '95vw',
  },
}))

interface DataGridFilterPopoverProps<TFilters extends FieldValues> {
  open: boolean
  anchorEl: HTMLElement | null
  onClose: () => void
  title: ReactNode
  filterForm: DataGridPageFilterForm<TFilters>
  /** Current committed filters (all fields — search/tab ride along invisibly). */
  filters: TFilters
  /** Every field at its schema default (the empty state). */
  emptyValues: TFilters
  /** Empty state + the `initialFilters` preset on top. */
  presetValues: TFilters
  /** Whether an `initialFilters` preset exists (shows the "Reset" action). */
  hasPreset: boolean
  setFilters: (updater: FiltersUpdater<TFilters>) => void
}

/**
 * The "docked" presentation of the filter form: a `Popover` anchored under the
 * Filters button, instead of the centered dialog. Same fields, Apply / Reset, and
 * dirty-gating — a `FormContainer` (mode `edit`, like the dialog opened via
 * `edit()`) owns the form, seeded from the live filters, and writes back through
 * `setFilters` on submit. `DataGridPage` renders this only in `dock` mode on wide
 * screens (small screens fall back to the dialog).
 */
export const DataGridFilterPopover = <TFilters extends FieldValues>({
  open,
  anchorEl,
  onClose,
  title,
  filterForm,
  filters,
  emptyValues,
  presetValues,
  hasPreset,
  setFilters,
}: DataGridFilterPopoverProps<TFilters>) => {
  const { t } = useTranslation('global')

  return (
    <DockedPopover
      open={open}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
    >
      {/* The Popover unmounts its children on close, so the FormContainer remounts
          on each open — seeding the form from the live filters (mount-on-open),
          which also resets the dirty gate. */}
      <Stack sx={{ maxHeight: '75vh' }}>
        <FormContainer<TFilters>
          mode="edit"
          useFormSetup={() => ({ defaultValues: filters as DefaultValues<TFilters> })}
          successMessage={false}
          hideActions
          onSubmit={(data) => {
            setFilters(data as unknown as FiltersUpdater<TFilters>)
            onClose()
            return data
          }}
        >
          {(methods) => {
            // A form-dialog content context around the container's form. `filterForm.content`
            // reads `ctx.form`; the rest are stubs sized to the popover's lifecycle.
            const ctx = {
              form: methods,
              props: undefined,
              submitting: methods.formState.isSubmitting,
              error: null,
              close: onClose,
              submit: () => {},
              run: (action: () => unknown) => void action(),
            } as unknown as FormDialogContentContext<TFilters, void, TFilters>
            return (
              <>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.5 }}>
                  <SectionTitle>{title}</SectionTitle>
                  <IconButton type="button" size="small" aria-label={t('dialog.close')} onClick={onClose}>
                    <Icon icon={X} size="sm" />
                  </IconButton>
                </Stack>
                <Divider />
                <Box sx={{ p: 2, overflowY: 'auto' }}>{filterForm.content(ctx)}</Box>
                <Divider />
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  sx={{ px: 2, py: 1.5 }}
                >
                  <Stack direction="row" spacing={1}>
                    <ActionButton
                      type="button"
                      tone="destructive"
                      onClick={() =>
                        methods.reset(emptyValues as DefaultValues<TFilters>, { keepDefaultValues: true })
                      }
                    >
                      {t('dataGridPage.clearFilters')}
                    </ActionButton>
                    {hasPreset && (
                      <ActionButton
                        type="button"
                        onClick={() =>
                          methods.reset(presetValues as DefaultValues<TFilters>, { keepDefaultValues: true })
                        }
                      >
                        {t('dataGridPage.resetFilters')}
                      </ActionButton>
                    )}
                  </Stack>
                  <ActionButton type="submit" emphasis="principal" disabled={!methods.formState.isDirty}>
                    {t('apply')}
                  </ActionButton>
                </Stack>
              </>
            )
          }}
        </FormContainer>
      </Stack>
    </DockedPopover>
  )
}
