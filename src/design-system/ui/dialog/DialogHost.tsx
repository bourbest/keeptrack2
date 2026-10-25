import { Dialog, DialogContent, Skeleton } from '@mui/material'
import { ReactNode, useEffect, useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldValues } from 'react-hook-form'
import { TONE_COLOR } from '../button'
import {
  FormBody,
  FormContainerContextValue,
  FormContainerProvider,
  FormMode,
  resolveSuccessMessage,
  useFormContainerContext,
} from '../components/Form'
import { FORM_MODES } from '../components/Form/types'
import { ErrorOutcome } from '../error'
import { ErrorContextBridge } from '../error/ErrorProvider'
import { useSnackbar } from '../snackbar'
import DialogBand from './DialogBand'
import DialogContentSkeleton from './DialogContentSkeleton'
import DialogFooter from './DialogFooter'
import DialogHeader from './DialogHeader'
import DialogScrollRegion, { scrollingPaperSx } from './DialogScrollRegion'
import DialogSearchBody from './DialogSearchBody'
import DialogSelectBody from './DialogSelectBody'
import {
  DIALOG_MODES,
  DialogContentContext,
  DialogHeaderSlot,
  DialogInstance,
  FormDialogContentContext,
  PerFormMode,
} from './types'
import { useDialogLifecycle } from './useDialogLifecycle'

// A per-mode `{ create, edit }` map — as opposed to a plain node, a render
// callback (a function), or an array. Form dialogs may pass one for `title` /
// `confirmLabel`; the host picks the matching entry by the opener's mode. A
// React element is an object too, but carries `$$typeof`, never a form-mode key.
// `FORM_MODES` is read inside the call (not at module load) so the dialog↔form↔
// error import cycle can't leave it uninitialized.
const isPerMode = <T,>(value: unknown): value is PerFormMode<T> =>
  typeof value === 'object' &&
  value !== null &&
  !('$$typeof' in value) &&
  (Object.keys(FORM_MODES) as FormMode[]).some((m) => m in value)

// Renders its children with the form lifecycle context. Module-level (stable)
// so the form never remounts when DialogHost re-renders — the children closure
// captures the latest host state on each render, the component identity does not
// change.
const FormLifecycle = ({
  children,
}: {
  children: (fc: FormContainerContextValue<FieldValues>) => ReactNode
}) => <>{children(useFormContainerContext<FieldValues>())}</>

// Runs a plain dialog's own `useDialogState` and renders its children with the
// result. It exists so the caller's hook has a component of its own: the host
// serves every variant, so calling the hook there would be a conditional hook
// call. Module-level (stable) and rendered only for a dialog that declares one,
// which it does for the whole instance — so the hook mounts once and its state
// survives every host re-render, the way `useForm` does in the form branch.
const DialogInstanceState = ({
  useDialogState,
  props,
  children,
}: {
  useDialogState: (props: unknown) => unknown
  props: unknown
  children: (state: unknown) => ReactNode
}) => <>{children(useDialogState(props))}</>

interface DialogHostProps {
  instance: DialogInstance
  /** Remove this instance from the provider stack (after the exit transition). */
  onClosed: () => void
}

type ContentCtx = DialogContentContext<unknown, unknown, unknown>
type FormCtx = FormDialogContentContext<FieldValues, unknown, unknown>
type HeaderSlot = DialogHeaderSlot<ContentCtx>

// One per open instance. Mounted when the dialog opens, unmounted after the MUI
// exit transition — this mount-on-open lifecycle is what nails `useForm`
// defaults and any in-content query to open time. Owns the lifecycle state
// machine and composes <Dialog> + DialogHeader/DialogContent/DialogFooter; the form
// branch wraps content+actions in FormContainer so Enter/Confirm submit natively.
const DialogHost = ({ instance, onClosed }: DialogHostProps) => {
  const { t } = useTranslation('global')
  const snackbar = useSnackbar()
  // Snapshot for rendering (title / content / labels / layout) — refreshed on
  // the host's own renders.
  const options = instance.descriptor.optionsRef.current
  // The app `ErrorProvider` context captured at the opener's call site. The host
  // is rendered by `DialogProvider` *outside* the app's `ErrorProvider`, so it
  // re-provides this around the dialog content (see `ErrorContextBridge`) — that
  // is what lets a blocking error raised in here (a 409 on submit) open its
  // dialog on top instead of degrading to an inline alert.
  const errorContext = instance.descriptor.errorContextRef.current
  // Read the LATEST options at call time. The host does not re-render when the
  // consumer re-renders, so event-fired handlers (confirm / submit / onError)
  // must re-read the ref to capture closures over the consumer's current state
  // (e.g. a useState updated while the dialog is open) rather than the stale
  // closure from the host's last render.
  const latestOptions = () => instance.descriptor.optionsRef.current

  // The latest content context, read by `onError` (fired outside render) and by
  // imperative `submit`/`run` closures.
  const ctxRef = useRef<ContentCtx>(null)
  // The latest form-dialog context, read by the form provider's `onSubmit` /
  // `onError` (both fire outside render — on Enter / a captured throw).
  const formCtxRef = useRef<FormCtx>(null)

  const lifecycle = useDialogLifecycle<unknown>({
    openInput: instance.openInput,
    disableDismiss: options.disableDismiss,
    resolve: instance.resolve,
    remove: onClosed,
  })

  const { phase, confirming, error, close } = lifecycle

  // `handle.close()` reaches the host through this — set on mount, cleared on unmount.
  useEffect(() => {
    instance.requestClose = () => close(null)
    return () => {
      instance.requestClose = undefined
    }
  }, [instance, close])

  // Base (non-form) content context — primary action is Confirm. `state` is
  // supplied by the plain branch, which is the only one that renders inside the
  // dialog's own `useDialogState`; every other branch has none.
  const buildBaseCtx = (state: unknown): ContentCtx => ({
    props: lifecycle.props,
    close: (result) => lifecycle.close(result),
    confirming,
    error,
    run: lifecycle.run,
    state,
    confirm: () => {
      const onConfirm = latestOptions().onConfirm
      if (onConfirm) lifecycle.run(() => onConfirm(ctxRef.current!))
      else lifecycle.close()
    },
  })

  const baseCtx = buildBaseCtx(undefined)
  ctxRef.current = baseCtx

  // The opener's form mode (`create` / `edit`), set on the instance at open.
  // Picks a per-mode `title` / `confirmLabel` map and gates the form's submit. A
  // plain dialog has no form mode — default to 'create'; its options never carry
  // a map.
  const mode: FormMode = instance.mode ?? 'create'

  // The plain / confirm dialog's purpose (`confirmation` | `destructive` |
  // `info`), which supplies its default confirm tone + label. Form dialogs never
  // set this — they derive both from their form `mode`.
  const dialogMode = options.mode ?? 'confirmation'

  // The confirm button's tone: an explicit `confirmTone` override wins; otherwise
  // a form dialog follows its form mode (so a `delete` submit is destructive) and
  // a plain / confirm dialog follows its dialog mode.
  const confirmTone =
    options.confirmTone ??
    (options.variant === 'form' ? FORM_MODES[mode].tone : DIALOG_MODES[dialogMode].tone)

  const explicitConfirmLabel = isPerMode<string>(options.confirmLabel)
    ? options.confirmLabel[mode]
    : options.confirmLabel
  // Default a form dialog's confirm label from the opener's mode (`create` →
  // "Create", `edit` → "Save"); a plain / confirm dialog from its dialog mode.
  const confirmLabel =
    explicitConfirmLabel ??
    (options.variant === 'form'
      ? t(FORM_MODES[mode].submitLabelKey)
      : t(DIALOG_MODES[dialogMode].confirmLabelKey))
  const cancelLabel = options.cancelLabel ?? t('dialog.cancel')

  const inLoading = phase === 'loading'
  const inLoadError = phase === 'loadError'
  const isOpenPhase = phase === 'open'

  const loadingBody: ReactNode =
    typeof options.loadingContent === 'function'
      ? options.loadingContent()
      : (options.loadingContent ?? <DialogContentSkeleton />)

  const renderErrorSurface = (): ReactNode =>
    error ? <ErrorOutcome error={error} overrides={latestOptions().onError} host="dialog" /> : null

  // Pick the per-mode entry first (if the slot is a `{ create, edit }` map), then
  // resolve it: a callback needs props → render once props resolve, skeleton
  // until then; a plain node renders immediately (even during the loading phase).
  const renderHeaderSlot = (
    slot: HeaderSlot | PerFormMode<HeaderSlot> | undefined,
    skeletonWidth: string,
  ): ReactNode => {
    const resolved = isPerMode<HeaderSlot>(slot) ? slot[mode] : slot
    if (typeof resolved === 'function') {
      return isOpenPhase ? resolved(ctxRef.current!) : <Skeleton width={skeletonWidth} />
    }
    return resolved
  }

  const renderAdditional = (ctx: ContentCtx): ReactNode => {
    const slot = options.additionalActions
    return typeof slot === 'function' ? slot(ctx) : slot
  }

  const renderConfirmTooltip = (ctx: ContentCtx): ReactNode => {
    const tip = options.confirmTooltip
    return typeof tip === 'function' ? tip(ctx) : tip
  }

  // Both are OR'd into the host's own state at the call sites: a consumer can add
  // a reason to be busy or gated, never lift the dialog's.
  const resolveConfirmFlag = (
    flag: boolean | ((ctx: ContentCtx) => boolean) | undefined,
    ctx: ContentCtx,
  ): boolean => (typeof flag === 'function' ? flag(ctx) : !!flag)

  // Link the dialog to its title so role="dialog" gets an accessible name —
  // `getByRole('dialog', { name: <title> })` then targets this exact instance.
  const titleId = useId()
  // Native <form> id shared by the in-content form and the footer's submit
  // button (the footer lives in DialogActions, outside the form element).
  const formId = useId()

  const dialogProps = {
    open: lifecycle.open,
    onClose: lifecycle.dismiss,
    maxWidth: options.maxWidth,
    fullWidth: options.fullWidth,
    'aria-labelledby': titleId,
    slotProps: {
      transition: { onExited: lifecycle.handleExited },
      // An edge-to-edge dialog caps its paper and turns it into a column so the
      // body below can own the leftover height. Applied in every phase, not just
      // the open one, so swapping the loading skeleton for the real body doesn't
      // resize the paper.
      ...(options.edgeToEdge ? { paper: { sx: scrollingPaperSx } } : {}),
    },
  }

  // The one header every branch renders: the tone-tinted icon tile plus the
  // title and subtitle.
  const renderHeader = (): ReactNode => (
    <DialogHeader
      icon={options.icon}
      iconColor={TONE_COLOR[confirmTone]}
      titleId={titleId}
      title={renderHeaderSlot(options.title, '60%')}
      subtitle={renderHeaderSlot(options.subtitle, '40%')}
    />
  )

  // --- Search branch (useSearchDialog) -------------------------------------
  // A search field + filtered list, no confirm/cancel footer. Picking a row
  // closes the dialog, resolving the opener with that item.
  if (options.variant === 'search' && options.search) {
    const search = options.search
    return (
      <ErrorContextBridge value={errorContext}>
        <DialogSearchBody
          open={lifecycle.open}
          fullWidth={options.fullWidth}
          maxWidth={options.maxWidth}
          items={search.items}
          placeholder={search.placeholder}
          onDismiss={lifecycle.dismiss}
          onExited={lifecycle.handleExited}
          onSelect={(item) => lifecycle.close(item)}
        />
      </ErrorContextBridge>
    )
  }

  // --- Select branch (useSelectDialog) -------------------------------------
  // A filter form + backend-driven selectable list + confirm/cancel footer.
  // Confirm resolves the opener with the chosen item(s); the body owns the
  // filter + selection state and reuses this instance's lifecycle for the
  // optional `onConfirm` (busy / error / close).
  if (options.variant === 'select' && options.select) {
    const select = options.select
    return (
      <ErrorContextBridge value={errorContext}>
        <DialogSelectBody
          open={lifecycle.open}
          preselected={lifecycle.props}
          fullWidth={options.fullWidth}
          maxWidth={options.maxWidth}
          config={select}
          onError={options.onError}
          confirming={confirming}
          error={error}
          run={lifecycle.run}
          close={(result) => lifecycle.close(result)}
          latestConfig={() => latestOptions().select!}
          onDismiss={lifecycle.dismiss}
          onExited={lifecycle.handleExited}
        />
      </ErrorContextBridge>
    )
  }

  // --- Form branch ---------------------------------------------------------
  if (options.variant === 'form' && options.form) {
    const form = options.form

    // Before props resolve (open-then-load) or on a load failure, FormContainer
    // can't be mounted yet (defaults need props). Show the frame + loading/error.
    if (!isOpenPhase) {
      return (
        <ErrorContextBridge value={errorContext}>
          <Dialog {...dialogProps}>
            {renderHeader()}
            <DialogContent dividers>{inLoadError ? renderErrorSurface() : loadingBody}</DialogContent>
            <DialogFooter
              cancelLabel={cancelLabel}
              onCancel={() => lifecycle.close()}
              hideCancel={options.hideCancel}
              confirmLabel={confirmLabel}
              confirmIcon={options.confirmIcon}
              hideConfirm={options.hideConfirm || inLoadError}
              confirmTone={confirmTone}
              confirmDisabled
            />
          </Dialog>
        </ErrorContextBridge>
      )
    }

    // Hoist out of the closure so the `typeof` narrowing survives (property
    // narrowing isn't preserved inside the nested useFormSetup callback).
    const { defaultValues } = form

    // Build the form-dialog content context from the container's lifecycle. The
    // container owns submitting/error; the dialog layers close-on-success over
    // `runAction` (a resolved value closes, `false` keeps it open).
    const buildFormCtx = (fc: FormContainerContextValue<FieldValues>): FormCtx => ({
      props: lifecycle.props,
      close: (result) => lifecycle.close(result),
      submitting: fc.loading,
      error: fc.error,
      run: (action) =>
        void fc.runAction(async () => {
          const outcome = await action()
          if (outcome !== false) lifecycle.close(outcome)
        }),
      submit: () => void fc.submit('primary'),
      form: fc.methods,
    })

    return (
      <ErrorContextBridge value={errorContext}>
        <Dialog {...dialogProps}>
          <FormContainerProvider<FieldValues>
            id={formId}
            mode={mode}
            useFormSetup={() => ({
              defaultValues:
                typeof defaultValues === 'function'
                  ? () => Promise.resolve(defaultValues(lifecycle.props))
                  : defaultValues,
              schema: form.schema,
            })}
            // Close on a successful submit; a throw is captured by the container
            // and surfaced in-content (read the latest options/ctx at call time).
            // The host fires the success snackbar itself — gated on the outcome
            // actually closing the dialog, which the container can't see — so the
            // container's own auto message is silenced below.
            onSubmit={async (values, _methods, origin) => {
              const outcome = await latestOptions().form!.onSubmit(values, formCtxRef.current!)
              if (outcome === false) return
              lifecycle.close(outcome)
              // A callback builds the message from the submit result (e.g. a
              // translation with params from the saved data), the values, and the
              // submit origin; an omitted message falls back to the mode's
              // default (`create` → "Created", `edit` → "Changes saved", …);
              // `false` stays silent.
              const { successMessage } = latestOptions().form!
              // A mode with no default key (`filters`) resolves to `false` (silent)
              // unless the form supplies its own `successMessage`.
              const { successMessageKey } = FORM_MODES[mode]
              const message = resolveSuccessMessage(
                successMessage,
                successMessageKey ? t(successMessageKey) : false,
                outcome,
                values,
                origin,
              )
              if (message !== false) snackbar.showSuccess(message)
            }}
            successMessage={false}
            onError={options.onError}
          >
            <FormLifecycle>
              {(fc) => {
                const formCtx = buildFormCtx(fc)
                formCtxRef.current = formCtx
                // The form context is a sibling of (not a subtype of) the base
                // context — it names the busy/trigger members submit/submitting
                // instead of confirming/confirm. The slots typed against the base
                // context (title / additionalActions / confirmTooltip) never read
                // those two members, so this cast is safe at runtime.
                const formCtxBase = formCtx as unknown as ContentCtx
                ctxRef.current = formCtxBase
                return (
                  <>
                    {renderHeader()}
                    <DialogContent dividers>
                      <FormBody<FieldValues> loadingContent={loadingBody}>
                        {() => form.content(formCtx)}
                      </FormBody>
                    </DialogContent>
                    <DialogFooter
                      additionalActions={renderAdditional(formCtxBase)}
                      confirmAdjacentActions={options.confirmAdjacentActions?.(formCtxBase)}
                      cancelLabel={cancelLabel}
                      onCancel={() => lifecycle.close()}
                      hideCancel={options.hideCancel}
                      cancelDisabled={fc.loading}
                      confirmLabel={confirmLabel}
                      confirmIcon={options.confirmIcon}
                      confirmTooltip={renderConfirmTooltip(formCtxBase)}
                      hideConfirm={options.hideConfirm}
                      confirmTone={confirmTone}
                      confirmType="submit"
                      confirmForm={formId}
                      confirmLoading={
                        fc.loading || resolveConfirmFlag(options.confirmLoading, formCtxBase)
                      }
                      // Gated by the form's `mode` (the same `canSubmit` the
                      // action row uses), so Confirm and a `FormSubmitButton`
                      // can never disagree.
                      confirmDisabled={
                        fc.loading ||
                        fc.defaultsLoading ||
                        !fc.canSubmit ||
                        resolveConfirmFlag(options.confirmDisabled, formCtxBase)
                      }
                    />
                  </>
                )
              }}
            </FormLifecycle>
          </FormContainerProvider>
        </Dialog>
      </ErrorContextBridge>
    )
  }

  // --- Plain branch (useDialog / useConfirmDialog) -------------------------

  // Every slot renders from here, so they all read the same `ctx` — and when the
  // dialog's own state changes, they all re-render together.
  const renderPlain = (state: unknown): ReactNode => {
    const ctx = buildBaseCtx(state)
    // The header slots and `confirm` read the ctx off the ref (they fire outside
    // this closure), so point it at the state-bearing one before rendering.
    ctxRef.current = ctx

    const { content } = options
    const renderContent = (): ReactNode => (typeof content === 'function' ? content(ctx) : content)

    // The toolbar sits outside the body but needs what the body has, so it
    // resolves only in the open phase, like the footer's own slots.
    const toolbar: ReactNode = isOpenPhase
      ? typeof options.toolbar === 'function'
        ? options.toolbar(ctx)
        : options.toolbar
      : undefined

    // An edge-to-edge body owns the scrolling itself, so it replaces the padded
    // content region — but only once there *is* a body: the loading skeleton and
    // a load error stay padded, since neither is the caller's edge-to-edge content.
    const body: ReactNode =
      options.edgeToEdge && isOpenPhase ? (
        <>
          {/* One band for both: neither the toolbar nor an error may scroll away
              with the rows, and two stacked bands would read as two ruled rows. */}
          {(toolbar || error) && (
            <DialogBand>
              {toolbar}
              {error && renderErrorSurface()}
            </DialogBand>
          )}
          <DialogScrollRegion>{renderContent()}</DialogScrollRegion>
        </>
      ) : (
        <>
          {toolbar && <DialogBand>{toolbar}</DialogBand>}
          <DialogContent dividers>
            {inLoading ? (
              loadingBody
            ) : inLoadError ? (
              renderErrorSurface()
            ) : (
              <>
                {renderErrorSurface()}
                {renderContent()}
              </>
            )}
          </DialogContent>
        </>
      )

    return (
      <>
        {renderHeader()}
        {body}
        <DialogFooter
          additionalActions={isOpenPhase ? renderAdditional(ctx) : undefined}
          confirmAdjacentActions={isOpenPhase ? options.confirmAdjacentActions?.(ctx) : undefined}
          cancelLabel={cancelLabel}
          onCancel={() => lifecycle.close()}
          hideCancel={options.hideCancel}
          cancelDisabled={confirming}
          confirmLabel={confirmLabel}
          confirmIcon={options.confirmIcon}
          confirmTooltip={isOpenPhase ? renderConfirmTooltip(ctx) : undefined}
          hideConfirm={options.hideConfirm || inLoadError}
          confirmTone={confirmTone}
          confirmLoading={
            confirming || (isOpenPhase && resolveConfirmFlag(options.confirmLoading, ctx))
          }
          confirmDisabled={
            inLoading ||
            confirming ||
            (isOpenPhase && resolveConfirmFlag(options.confirmDisabled, ctx))
          }
          onConfirm={() => ctx.confirm()}
        />
      </>
    )
  }

  const { useDialogState } = options

  return (
    <ErrorContextBridge value={errorContext}>
      <Dialog {...dialogProps}>
        {/* Mounted from the open phase on, so the caller's hook sees real props
            from its very first render (an open-then-load has none until then). */}
        {useDialogState && isOpenPhase ? (
          <DialogInstanceState useDialogState={useDialogState} props={lifecycle.props}>
            {renderPlain}
          </DialogInstanceState>
        ) : (
          renderPlain(undefined)
        )}
      </Dialog>
    </ErrorContextBridge>
  )
}

export default DialogHost
