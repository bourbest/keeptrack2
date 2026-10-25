import { Box, CircularProgress } from '@mui/material'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { ErrorOutcome, type AnyError, type ErrorOverrides } from '../../error'
import { useFeatureSwitchContext } from '../../feature-switch/context'
import { useAppUser } from '../../user/context'
import { evaluateAccess, type CanQuery } from '../../user/useCan'
import NotFound from './NotFound'
import { useResolvedParams } from './params'
import { resolveTier } from './resolve'
import type {
  ResolvedParams,
  ResolvedResources,
  ResourceContainerProps,
  ResourceMap,
} from './types'

const DefaultLoading = (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
    <CircularProgress />
  </Box>
)

const renderLoading = (loadingContent?: ReactNode | (() => ReactNode)): ReactNode =>
  typeof loadingContent === 'function' ? loadingContent() : (loadingContent ?? DefaultLoading)

const renderError = (error: AnyError, errorOverrides?: ErrorOverrides): ReactNode => (
  <ErrorOutcome error={error} overrides={errorOverrides} host="page" />
)

// The access tier: evaluate `can` against the resolved resources. A child
// component so the access hooks fire only when a `can` rule is actually supplied.
const AccessGate = <T,>({
  can,
  resources,
  accessRedirect,
  children,
}: {
  can: CanQuery<T>
  resources: T
  accessRedirect?: string
  children: ReactNode
}): ReactNode => {
  const user = useAppUser()
  const { flags } = useFeatureSwitchContext()
  if (evaluateAccess(can, user, flags, resources)) return <>{children}</>
  return <Navigate to={accessRedirect ?? '/'} replace />
}

// Gate resolved `children` through the access tier when a `can` rule is present.
const renderGated = <T,>(
  content: ReactNode,
  resources: T,
  can: CanQuery<T> | undefined,
  accessRedirect: string | undefined,
): ReactNode =>
  can ? (
    <AccessGate can={can} resources={resources} accessRedirect={accessRedirect}>
      {content}
    </AccessGate>
  ) : (
    <>{content}</>
  )

// The internal data-loading engine behind `PageContainer`'s resource mode. It
// validates the URL param(s), loads a param-keyed primary resource (404 →
// `NotFound`), optionally loads secondary resources derived from the loaded
// primary (mounted as a second stage, so their keys are real non-null values and
// no `enabled` plumbing is needed), and only then renders `children` with every
// required resource non-null and fully typed. Loading and not-found/error
// surfaces are handled automatically; override them via `loadingContent` /
// `notFound` / `errorOverrides`.
//
// Not exported from `@ds/ui`: consumers reach this through `PageContainer`'s
// resource props (`params` / `usePrimary` / `useSecondary`). See PageContainer.
//
// @example
//   <ResourceGate
//     params="id"
//     usePrimary={({ id }) => ({ merchant: useMerchantQuery(id) })}
//     useSecondary={({ merchant }) => ({
//       paymentPlans: useMerchantPaymentPlans(merchant.id),
//       parentMerchant: optional(useMerchantQuery(merchant.parentId)),
//     })}
//   >
//     {({ merchant, paymentPlans, parentMerchant }) => (
//       <EditMerchantForm merchant={merchant} plans={paymentPlans} parent={parentMerchant} />
//     )}
//   </ResourceGate>
export const ResourceGate = <
  P extends string | readonly string[],
  PSchema,
  Primary extends ResourceMap,
  Secondary extends ResourceMap = Record<never, never>,
>({
  params,
  paramsSchema,
  usePrimary,
  useSecondary,
  children,
  can,
  accessRedirect,
  notFound,
  loadingContent,
  errorOverrides,
}: ResourceContainerProps<P, PSchema, Primary, Secondary>): ReactNode => {
  const resolved = useResolvedParams(params, paramsSchema)
  if (!resolved.valid) return <>{notFound ?? <NotFound />}</>

  return (
    <PrimaryStage
      resolvedParams={resolved.params as ResolvedParams<P, PSchema>}
      usePrimary={usePrimary}
      useSecondary={useSecondary}
      renderChildren={children}
      can={can}
      accessRedirect={accessRedirect}
      notFound={notFound}
      loadingContent={loadingContent}
      errorOverrides={errorOverrides}
    />
  )
}

type GateResources<Primary extends ResourceMap, Secondary extends ResourceMap> =
  ResolvedResources<Primary> & ResolvedResources<Secondary>

interface PrimaryStageProps<
  Params extends object,
  Primary extends ResourceMap,
  Secondary extends ResourceMap,
> {
  resolvedParams: Params
  usePrimary: (params: Params) => Primary
  useSecondary?: (primary: ResolvedResources<Primary>) => Secondary
  renderChildren: (
    resources: ResolvedResources<Primary> & ResolvedResources<Secondary>,
    params: Params,
  ) => ReactNode
  can?: CanQuery<GateResources<Primary, Secondary>>
  accessRedirect?: string
  notFound?: ReactNode
  loadingContent?: ReactNode | (() => ReactNode)
  errorOverrides?: ErrorOverrides
}

// Stage 1. Runs `usePrimary`, aggregates the primary tier, and either shows the
// loading / not-found / error surface or advances. When a secondary factory is
// present it mounts `SecondaryStage` (a fresh subtree) so the secondary query
// hooks fire only after the primary has resolved.
const PrimaryStage = <
  Params extends object,
  Primary extends ResourceMap,
  Secondary extends ResourceMap,
>({
  resolvedParams,
  usePrimary,
  useSecondary,
  renderChildren,
  can,
  accessRedirect,
  notFound,
  loadingContent,
  errorOverrides,
}: PrimaryStageProps<Params, Primary, Secondary>): ReactNode => {
  const primary = usePrimary(resolvedParams)
  const outcome = resolveTier(primary, 'primary')

  if (outcome.kind === 'loading') return renderLoading(loadingContent)
  if (outcome.kind === 'notFound') return <>{notFound ?? <NotFound />}</>
  if (outcome.kind === 'error') return renderError(outcome.error, errorOverrides)

  const primaryData = outcome.data as ResolvedResources<Primary>

  if (!useSecondary) {
    const data = primaryData as GateResources<Primary, Secondary>
    return renderGated(renderChildren(data, resolvedParams), data, can, accessRedirect)
  }

  return (
    <SecondaryStage
      primaryData={primaryData}
      resolvedParams={resolvedParams}
      useSecondary={useSecondary}
      renderChildren={renderChildren}
      can={can}
      accessRedirect={accessRedirect}
      loadingContent={loadingContent}
      errorOverrides={errorOverrides}
    />
  )
}

interface SecondaryStageProps<
  Params extends object,
  Primary extends ResourceMap,
  Secondary extends ResourceMap,
> {
  primaryData: ResolvedResources<Primary>
  resolvedParams: Params
  useSecondary: (primary: ResolvedResources<Primary>) => Secondary
  renderChildren: (
    resources: ResolvedResources<Primary> & ResolvedResources<Secondary>,
    params: Params,
  ) => ReactNode
  can?: CanQuery<GateResources<Primary, Secondary>>
  accessRedirect?: string
  loadingContent?: ReactNode | (() => ReactNode)
  errorOverrides?: ErrorOverrides
}

// Stage 2. Runs `useSecondary` with the loaded primary data, aggregates the
// secondary tier, and renders `children` with the merged resources once
// everything required is ready. A secondary `404` is an error here, never
// `NotFound` (so `resolveTier` never yields `notFound` for this tier).
const SecondaryStage = <Params extends object, Primary extends ResourceMap, Secondary extends ResourceMap>({
  primaryData,
  resolvedParams,
  useSecondary,
  renderChildren,
  can,
  accessRedirect,
  loadingContent,
  errorOverrides,
}: SecondaryStageProps<Params, Primary, Secondary>): ReactNode => {
  const secondary = useSecondary(primaryData)
  const outcome = resolveTier(secondary, 'secondary')

  if (outcome.kind === 'loading') return renderLoading(loadingContent)
  if (outcome.kind === 'error') return renderError(outcome.error, errorOverrides)

  const secondaryData = outcome.data as ResolvedResources<Secondary>
  const data = { ...primaryData, ...secondaryData } as GateResources<Primary, Secondary>
  return renderGated(renderChildren(data, resolvedParams), data, can, accessRedirect)
}

export default ResourceGate
