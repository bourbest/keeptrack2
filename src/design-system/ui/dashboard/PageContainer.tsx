import { Box, Chip, Container, Link, Stack, type ContainerProps } from '@mui/material'
import { ArrowLeft, type LucideIcon } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import IconTile, { type IconTileColor } from '../components/IconTile'
import { Appear } from '../motion'
import {
  ResourceGate,
  type ResolvedParams,
  type ResolvedResources,
  type ResourceMap,
} from '../components/ResourceContainer'
import { EnumChip, type EnumColor, type EnumObject } from '../enum'
import type { ErrorOverrides } from '../error'
import type { CanQuery } from '../user'
import { useHybridBack } from '../navigation'
import { Caption, Dash, Eyebrow, MetaValue, Overline, PageTitle, Subtitle } from '../typography'
import { useReportPageContentLayout } from './pageContentLayout'

/**
 * The status chip rendered inline to the right of the title. Not a free-form
 * `ReactNode`: it's either a *manual* descriptor (an icon + label, and an
 * optional themed color) or an *enum* `{ set, value }` pair delegated to
 * {@link EnumChip} — the same single source the DataGrid `enum` column and
 * `EnumBanner` read, so a page's status pill can never disagree with them.
 */
export type PageTitleChip<E extends EnumObject = EnumObject> =
  | { set: E; value: E[keyof E]; label?: never; icon?: never; color?: never }
  | { label: string; icon?: LucideIcon; color?: EnumColor; set?: never; value?: never }

/** Renders a {@link PageTitleChip} — enum-backed via `EnumChip`, or a manual soft chip. */
const TitleChip = ({ chip }: { chip: PageTitleChip }) =>
  chip.set ? (
    <EnumChip set={chip.set} value={chip.value} />
  ) : (
    <Chip color={chip.color} icon={chip.icon ? <Icon icon={chip.icon} size="sm" /> : undefined} label={chip.label} />
  )

/**
 * One item on the subtitle **meta row** — a labeled fact about the page's subject
 * (`Beneficiary: Albert Testname`), optionally followed by a compact pill for a
 * terse code that would read as noise as a fact of its own (`FR | ON`).
 *
 * Both strings render as given: translate the label and format the value at the
 * call site. Deliberately *not* a `ReactNode` — the row's whole job is uniform
 * label/value pairs, so every page's meta row reads the same, and the label/value
 * separator stays one localized decision instead of per-page punctuation.
 */
export interface PageMetaItem {
  label: string
  value: string
  /** A short code pill after the value — a language/region code, a unit, a short flag. */
  tag?: string
}

/**
 * What `subtitle` accepts: **one** descriptive deck line, **or** a meta row of
 * labeled facts (see {@link PageMetaItem}). A union rather than a second prop, so
 * a page can't declare both and end up with two supporting lines.
 */
export type PageSubtitle = string | PageMetaItem[]

/**
 * The rich form of `overline`, the way `PageMetaItem` is the rich form of
 * `subtitle`. The two variants are two roles from the typography roster — the
 * roster locks case and weight, so a different look is a different role.
 */
export interface PageOverline {
  /** The eyebrow text. */
  label: string
  /** `'default'` is the quiet {@link Overline} — normal case, muted; `'accent'` is the uppercase {@link Eyebrow}. */
  variant?: 'default' | 'accent'
  /** Optional lucide icon rendered as a tile before the text, in either variant. */
  icon?: LucideIcon
}

/** The eyebrow row. A Stack in both cases: with no icon it holds a single child. */
const PageOverlineRow = ({ overline }: { overline: string | PageOverline }) => {
  const { label, variant = 'default', icon } =
    typeof overline === 'string' ? ({ label: overline } as PageOverline) : overline
  // The tint is a consequence of the variant, not a knob, the way the `Overline`
  // role IS muted. `accent` is the brand's own, already resolved per scheme.
  const color: IconTileColor = variant === 'default' ? 'primary' : 'accent'
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
      {icon && <IconTile icon={icon} color={color} />}
      {variant === 'accent' ? (
        <Eyebrow sx={{ color: `${color}.main` }}>{label}</Eyebrow>
      ) : (
        <Overline>{label}</Overline>
      )}
    </Stack>
  )
}

/**
 * The meta row a list-valued `subtitle` renders: labeled values separated by a
 * muted {@link Dash}, wrapping onto further lines when the row outgrows the
 * viewport. It sits in the same slot as a string subtitle.
 */
const PageMetaRow = ({ items }: { items: PageMetaItem[] }) => {
  const { t } = useTranslation('global')
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap spacing={1} sx={{ mt: 0.5 }}>
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 && <Dash />}
          <Box sx={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
            <Caption>{item.label + t('labelSeparator')}</Caption>
            <MetaValue>{item.value}</MetaValue>
            {item.tag && <Chip size="small" label={item.tag} />}
          </Box>
        </Fragment>
      ))}
    </Stack>
  )
}

/**
 * A header value that, in resource mode, may instead be a function of the loaded
 * resources — so a title can read `merchant.name`, a chip its status, etc. In
 * static mode these props are plain values.
 */
type Resolvable<T, D> = T | ((data: D) => T)

/** The merged, fully-loaded resources handed to a resource-mode page. */
type LoadedData<Primary extends ResourceMap, Secondary extends ResourceMap> = ResolvedResources<Primary> &
  ResolvedResources<Secondary>

const resolve = <T, D>(value: Resolvable<T, D> | undefined, data: D): T | undefined =>
  typeof value === 'function' ? (value as (d: D) => T)(data) : value

/**
 * A single back destination: a parent path and its optional link label
 * (`label` defaults to the translated "Back"; grouping it with `to` keeps a
 * label from being set without a target).
 */
export interface BaseBackTarget {
  to: string
  label?: string
}

/**
 * A back link to the semantic parent. When set, a back arrow + label renders
 * above the title. It's a real link (so middle/cmd click opens the parent in a
 * new tab), whose left-click does path-aware history back: `navigate(-1)` when
 * the entry you came from IS the target — restoring its filters/pagination —
 * otherwise it navigates there. Replaces the former breadcrumb trail.
 *
 * A page reachable from more than one parent lists the others in `alternates`.
 * The link resolves against the entry you actually came from (the previous
 * history entry): if it matches `to` or any `alternates` entry, that target's
 * label shows and back restores it; otherwise the link falls back to `to` —
 * which is therefore the default parent for deep links / unknown referrers.
 *
 * Requires `<LocationHistoryTracker />` mounted near the app root — for the
 * `navigate(-1)` restoration, and (with `alternates`) to pick the matching
 * label. Without it, back always shows `to`'s label and navigates to `to`.
 */
export interface BackTarget extends BaseBackTarget {
  /** Other parents this page can be reached from. Not recursive — alternates carry no alternates of their own. */
  alternates?: BaseBackTarget[]
}

/** Layout props shared by both modes. */
interface PageLayoutProps {
  /**
   * Cap + center the content at this breakpoint. **Omit for the default full width**
   * (content fills the available area minus the gutter). Set it only on text-heavy
   * pages that want a narrow, centered reading column (e.g. a simple form).
   */
  maxWidth?: ContainerProps['maxWidth']
  /**
   * By default the page content fades + rises in on mount (a subtle, coordinated
   * "page settles in"). Set `true` to disable it for pages with a custom
   * full-height/flex layout that a wrapping element would disturb.
   */
  disableContentAnimation?: boolean
}

/**
 * Static mode — a plain page wrapper (the original `PageContainer`). No data
 * loading; header/children are rendered as given.
 */
export interface StaticPageContainerProps<CE extends EnumObject = EnumObject> extends PageLayoutProps {
  /** Discriminant: absent in static mode. */
  usePrimary?: never
  /** Optional back link to the semantic parent. See {@link BackTarget}. */
  back?: BackTarget
  /** Optional eyebrow above the title — a string, or a {@link PageOverline} for the accent look and/or an icon tile. */
  overline?: string | PageOverline
  /** Main heading. Omit to use the container purely as a centered content wrapper. */
  title?: string
  /** Optional status chip rendered inline to the right of the title — an icon+label descriptor or an enum `{ set, value }`. */
  chip?: PageTitleChip<CE>
  /** Optional supporting line under the title — a sentence, or a list of `{ label, value }` facts rendered as a meta row. */
  subtitle?: PageSubtitle
  /** Optional actions rendered at the header's right (buttons, etc.). */
  actions?: ReactNode
  /** Page content rendered under the header. */
  children?: ReactNode
}

/**
 * Resource mode — the page gates on its TanStack-Query resources before
 * rendering. Validates the URL param(s), loads a param-keyed *primary* resource
 * (404 → `NotFound`), optionally loads *secondary* resources derived from it,
 * then renders the page once everything is present and non-null. The *whole*
 * shell is gated: nothing (title, body) shows during loading, and a 404
 * never renders under a stale title. Header props may be a value or a
 * function of the loaded data.
 */
export interface ResourcePageContainerProps<
  P extends string | readonly string[],
  PSchema,
  Primary extends ResourceMap,
  Secondary extends ResourceMap = Record<never, never>,
  CE extends EnumObject = EnumObject,
> extends PageLayoutProps {
  /**
   * The URL param name (single) or names (list) required to identify the
   * resource. Read via `useParams`; any missing param → `NotFound`. Narrowed
   * from `string | undefined` to `string` (or the `paramsSchema` output) before
   * reaching `usePrimary`. Optional — omit it for a resource page that has no URL
   * params (a singleton page keyed off the current user/merchant), where
   * `usePrimary` takes no args; it defaults to an empty param list.
   */
  params?: P
  /**
   * Optional yup validation/transform for the params. A *field* schema for a
   * single param (`yup.number().integer()`), or an *object* schema keyed by the
   * names for a list (`yup.object({ id: yup.string().uuid() })`). A failed cast
   * is treated like a missing param → `NotFound`. Its inferred output re-types
   * what `usePrimary` receives.
   */
  paramsSchema?: PSchema
  /**
   * Stage 1 — the param-keyed root resource(s). Called inside the page, so its
   * query hooks run at mount with the validated params. A primary `404` surfaces
   * as `NotFound` (a bad/stale URL is the user's to fix); any other primary error
   * surfaces through `errorOverrides` / the app registry.
   */
  usePrimary: (params: ResolvedParams<P, PSchema>) => Primary
  /**
   * Stage 2 (optional) — resources derived from the loaded primary. It mounts
   * only after the primary has resolved, so its query keys are real, non-null
   * values (`merchant.id`) — no page-level `enabled` plumbing. Any secondary
   * error, *including 404*, surfaces through `errorOverrides` / the app registry.
   */
  useSecondary?: (primary: ResolvedResources<Primary>) => Secondary
  /**
   * Optional back link to the semantic parent (see {@link BackTarget}). May be a
   * plain target or a function of the validated params — the same params handed
   * to `usePrimary` — so a detail page can point back to its parent (e.g.
   * `({ id }) => ({ to: `/orders/${id}` })`) without re-reading `useParams`.
   */
  back?: BackTarget | ((params: ResolvedParams<P, PSchema>) => BackTarget)
  /** Optional eyebrow above the title — a string, or a {@link PageOverline}. May read the loaded data. */
  overline?: Resolvable<string | PageOverline, LoadedData<Primary, Secondary>>
  /** Main heading. May read the loaded data (e.g. the entity's name). */
  title?: Resolvable<string, LoadedData<Primary, Secondary>>
  /** Optional status chip inline to the right of the title — an icon+label descriptor or an enum `{ set, value }`, and may read the loaded data. */
  chip?: Resolvable<PageTitleChip<CE>, LoadedData<Primary, Secondary>>
  /** Optional supporting line under the title — a sentence, or a list of `{ label, value }` facts rendered as a meta row. May read the loaded data. */
  subtitle?: Resolvable<PageSubtitle, LoadedData<Primary, Secondary>>
  /** Optional actions rendered at the header's right (buttons, etc.). */
  actions?: Resolvable<ReactNode, LoadedData<Primary, Secondary>>
  /**
   * Page content, rendered only once every required resource is loaded. Receives
   * the merged, fully-typed resources — required ones non-null, `optional(...)`
   * ones `T | undefined`. For a two-column layout (a summary/actions aside beside
   * the content), compose a `SplitContainer` here — and, when the aside needs the
   * loaded data or form state, seed a `FormContainer` from `data` right here too.
   * For a page whose subject has several facets, compose a `PageTabs` here; the
   * loaded data is already in scope, so each tab's `content` reads it directly.
   */
  children: (data: LoadedData<Primary, Secondary>) => ReactNode
  /**
   * Wraps the resolved page — header **and** body together — in context the loaded
   * data defines: a page-scoped provider keyed off the record, a `FormContainer`
   * seeded from it. The one thing `children` cannot do, since the header is its
   * sibling: this is how a header action and the body share one source of truth.
   * Runs after the access tier, so a denied page never mounts it.
   *
   * It is for **providers**, not layout: render `page` exactly once and add no
   * visual chrome. Layout belongs in `children` (see `SplitContainer`). Nest
   * several by nesting them in the one callback.
   */
  providers?: (data: LoadedData<Primary, Secondary>, page: ReactNode) => ReactNode
  /** The access tier — evaluated after resources resolve, against them. Denied → redirect to `accessRedirect` (default `/`). */
  can?: CanQuery<LoadedData<Primary, Secondary>>
  /** Where a `can` denial redirects. A path; defaults to home (`/`). */
  accessRedirect?: string
  /** Shown when a required param is missing/invalid or a primary resource 404s. Default: the built-in `NotFound`. */
  notFound?: ReactNode
  /** Shown while any required resource is still loading. Default: a centered spinner. */
  loadingContent?: ReactNode | (() => ReactNode)
  /** Per-call error overrides for a non-404 primary error or any secondary error. */
  errorOverrides?: ErrorOverrides
}

export type PageContainerProps<
  P extends string | readonly string[] = string,
  PSchema = unknown,
  Primary extends ResourceMap = ResourceMap,
  Secondary extends ResourceMap = Record<never, never>,
  CE extends EnumObject = EnumObject,
> = StaticPageContainerProps<CE> | ResourcePageContainerProps<P, PSchema, Primary, Secondary, CE>

/** Back arrow + label rendered as a router link with hybrid-back behavior.
 *  `mb` is the gap to what follows: an overline row wants more air than a title. */
const BackLink = ({ back, mb }: { back: BackTarget; mb: number }) => {
  const { t } = useTranslation('global')
  const { href, label, onClick } = useHybridBack(back, back.alternates)
  return (
    <Link
      href={href}
      onClick={onClick}
      color="inherit"
      underline="hover"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb }}
    >
      <Icon icon={ArrowLeft} size="sm" />
      <Caption sx={{ color: 'inherit' }}>{label ?? t('back')}</Caption>
    </Link>
  )
}

/** The resolved (plain-value) props the visual shell renders. */
interface PageShellProps extends PageLayoutProps {
  back?: BackTarget
  overline?: string | PageOverline
  title?: string
  chip?: PageTitleChip
  subtitle?: PageSubtitle
  actions?: ReactNode
  children?: ReactNode
}

/** True when the page has any header content (back link / overline / title / chip / subtitle / actions). In
 *  resource mode these may be functions of the loaded data — their mere presence still counts (for the frame's
 *  top padding), which is why the param is typed loosely. */
const pageHasHeader = (p: {
  back?: unknown
  overline?: unknown
  title?: unknown
  chip?: unknown
  subtitle?: unknown
  actions?: unknown
}): boolean => Boolean(p.back || p.overline || p.title || p.chip || p.subtitle || p.actions)

/**
 * The page content frame — full width by default (fills the content area minus the gutter), so content sits
 * against the nav and stretches as the sidebar toggles instead of floating in a centered column. Pass `maxWidth`
 * to cap + center a page (e.g. a text-heavy form). Both the loaded content and the loading skeleton render inside
 * it so they stay aligned. Horizontal gutters come from Container's native gutter system — the same one the
 * page-action footer uses, so their contents align, themeable in one place (MuiContainer).
 */
const PageFrame = ({
  maxWidth = false,
  hasBack,
  children,
}: Pick<PageLayoutProps, 'maxWidth'> & { hasBack?: boolean; children: ReactNode }) => {
  // Report our content width to the dashboard shell so a pinned page-action footer
  // aligns to it — full width whenever no `maxWidth` cap is set.
  useReportPageContentLayout({ fullWidth: !maxWidth, maxWidth })
  // Top/bottom breathing room under the app bar, matched to the mockup's `py-6`
  // (spacing(3) = 24px desktop / spacing(2) = 16px xs). A back link is itself a
  // line of air above the title, so it takes the top padding down with it.
  return (
    <Container
      maxWidth={maxWidth}
      sx={{ pt: hasBack ? { xs: 1, sm: 1.5 } : { xs: 2, sm: 3 }, pb: { xs: 2, sm: 3 } }}
    >
      {children}
    </Container>
  )
}

/**
 * The header (back link, overline, title + chip, subtitle, right-aligned actions) followed by the body, rendered
 * inside a {@link PageFrame}. Split from the frame so the frame can wrap both the loaded content and the loading
 * skeleton, keeping them aligned. For a sticky side column, compose a `SplitContainer` in the body.
 */
const PageContent = ({
  overline,
  title,
  chip,
  subtitle,
  back,
  actions,
  children,
  disableContentAnimation,
}: PageShellProps) => {
  // One supporting line, two shapes: a plain deck sentence or a meta row of labeled
  // facts. An empty list contributes nothing — not even header padding.
  const subtitleContent = Array.isArray(subtitle)
    ? subtitle.length > 0 && <PageMetaRow items={subtitle} />
    : subtitle && <Subtitle sx={{ mt: 0.5 }}>{subtitle}</Subtitle>

  const header = pageHasHeader({ back, overline, title, chip, subtitle: subtitleContent, actions }) ? (
    <Box sx={{ mb: 3 }}>
      {back && <BackLink back={back} mb={overline ? 2 : 0.5} />}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'flex-start' }}
        justifyContent="space-between"
        spacing={2}
      >
        <Box>
          {overline && <PageOverlineRow overline={overline} />}
          {(title || chip) && (
            <Stack direction="row" alignItems="center" spacing={1}>
              {title && <PageTitle>{title}</PageTitle>}
              {chip && <TitleChip chip={chip} />}
            </Stack>
          )}
          {subtitleContent}
        </Box>
        {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
      </Stack>
    </Box>
  ) : null

  // The content fades + rises in on mount (a subtle, coordinated page entrance);
  // the header stays put so the title doesn't move. The wrapper stays mounted
  // across a composed `PageTabs`'s tab switches, so the entrance plays once per
  // page, not per click. Opt out per page via `disableContentAnimation` for custom
  // full-height layouts.
  return (
    <>
      {header}
      {disableContentAnimation ? children : <Appear>{children}</Appear>}
    </>
  )
}

/**
 * Runs a resource page's `providers` callback in its own render pass, so a `can`
 * denial — decided by the gate's access tier while it renders this subtree —
 * redirects without the callback firing at all. Adds no element of its own.
 */
const PageProviders = <D,>({
  providers,
  data,
  page,
}: {
  providers: (data: D, page: ReactNode) => ReactNode
  data: D
  page: ReactNode
}): ReactNode => providers(data, page)

/**
 * The page wrapper for the dashboard content area, in two modes:
 *
 * - **Static** — a centered, max-width column with an optional uniform heading
 *   (back link, overline, title + subtitle, actions) above the page content.
 *   Content is centered by default — pass `fullWidth` to span the whole content
 *   area. Wrap every screen in one. For a sticky side column, compose a
 *   `SplitContainer` in the content.
 *
 * - **Resource** — pass `params` + `usePrimary` (and optionally `useSecondary`)
 *   to gate the page on its TanStack-Query resources. The whole shell renders
 *   only once everything is loaded, so the title can read the loaded data
 *   and nothing flashes during loading; loading, 404, and error surfaces are
 *   handled for you. Reach for it on any detail/edit page instead of hand-wiring
 *   `useParams` + a stack of `useQuery` hooks + `isLoading` checks.
 *
 * For a page whose subject has several facets, compose a `PageTabs` in the
 * content — on its own directly under the header, or below a summary the tabs
 * belong to. The page's route then declares a trailing `:tab?` segment
 * (`path="merchants/:id/:tab?"`) and each facet gets its own URL.
 */
const PageContainer = <
  P extends string | readonly string[] = string,
  PSchema = unknown,
  Primary extends ResourceMap = ResourceMap,
  Secondary extends ResourceMap = Record<never, never>,
  CE extends EnumObject = EnumObject,
>(
  props: PageContainerProps<P, PSchema, Primary, Secondary, CE>,
): ReactNode => {
  // Static mode: the frame + content directly (the spread's extra `usePrimary` is undefined and ignored).
  if (!props.usePrimary) {
    return (
      <PageFrame maxWidth={props.maxWidth} hasBack={Boolean(props.back)}>
        <PageContent {...props} />
      </PageFrame>
    )
  }

  const {
    // Default to an empty param list so a singleton resource page (no URL params) can omit `params` entirely.
    params = [] as unknown as P,
    paramsSchema,
    usePrimary,
    useSecondary,
    back,
    overline,
    title,
    chip,
    subtitle,
    actions,
    children,
    providers,
    can,
    accessRedirect,
    notFound,
    loadingContent,
    errorOverrides,
    ...layout
  } = props

  // The frame wraps the whole gate, so `loadingContent` renders inside the same Container as the loaded content
  // (aligned gutters + padding) — no per-branch wrapping.
  return (
    <PageFrame maxWidth={layout.maxWidth} hasBack={Boolean(back)}>
      <ResourceGate
        params={params}
        paramsSchema={paramsSchema}
        usePrimary={usePrimary}
        useSecondary={useSecondary}
        can={can}
        accessRedirect={accessRedirect}
        notFound={notFound}
        loadingContent={loadingContent}
        errorOverrides={errorOverrides}
      >
        {(data: LoadedData<Primary, Secondary>, resolvedParams: ResolvedParams<P, PSchema>) => {
          const page = (
            <PageContent
              {...layout}
              back={resolve(back, resolvedParams)}
              overline={resolve(overline, data)}
              title={resolve(title, data)}
              chip={resolve(chip, data)}
              subtitle={resolve(subtitle, data)}
              actions={resolve(actions, data)}
            >
              {children(data)}
            </PageContent>
          )
          // Outside PageContent, so one provider instance spans the header and the
          // body — a resolved `actions` tree renders under it like the body does.
          return providers ? <PageProviders providers={providers} data={data} page={page} /> : page
        }}
      </ResourceGate>
    </PageFrame>
  )
}

export default PageContainer
