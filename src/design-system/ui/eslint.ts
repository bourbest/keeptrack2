import type { ESLint, Rule } from 'eslint'
import { defineConfig } from 'eslint/config'

// Minimal structural shapes for the AST nodes the rule reads — keeps this
// one-rule plugin from depending on @typescript-eslint/utils just for types.
// All leaves optional so real (TS-)ESTree nodes stay assignable to these
// loosened shapes — ESLint's NodeListener types the known keys strictly.
interface ImportSpecifierNode {
  type?: string
  importKind?: 'type' | 'value'
  imported?: { type?: string; name?: string }
  local?: { name?: string }
}
interface ImportDeclarationNode {
  importKind?: 'type' | 'value'
  source?: { value?: unknown }
  specifiers?: ImportSpecifierNode[]
}
interface JSXAttributeNode {
  type?: string
  name?: { type?: string; name?: string }
}
interface JSXOpeningElementNode {
  name?: { type?: string; name?: string }
  attributes?: JSXAttributeNode[]
}
interface PropertyNode {
  key?: { type?: string; name?: string; value?: unknown }
  computed?: boolean
  parent?: { type?: string }
}
interface LiteralNode {
  value?: unknown
}
// A property/attribute *value* slot — any expression node, of which only a literal
// carries `value`. `type` keeps the shape non-weak, so real nodes stay assignable.
interface ValueNode {
  type?: string
  value?: unknown
}
interface TemplateElementNode {
  value?: { raw?: string }
}
interface CallExpressionNode {
  callee?: { type?: string; name?: string }
}

/**
 * Bans rendering a `lucide-react` icon directly as JSX (`<Lock size={20} />`),
 * which lets arbitrary sizes/colors leak in. Icons must go through `@ds/ui`'s
 * `<Icon icon={Lock} size="sm" color="warning" />` wrapper, whose size/color are
 * closed presets. Passing the icon as a *value* (`icon={Lock}`) is still fine —
 * only JSX rendering of an imported lucide name is flagged, so the wrapper
 * itself (which renders a prop, not an import) is unaffected.
 */
const noLucideJsx: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Render lucide icons via the <Icon> wrapper, not directly.' },
    messages: {
      useWrapper:
        'Render icons through `<Icon icon={{{name}}} … />` (from @ds/ui), not `<{{name}}>` directly — ' +
        'this keeps icon size and color on the design-system presets.',
    },
    schema: [],
  },
  create(context) {
    const lucide = new Set<string>()
    return {
      ImportDeclaration(node: ImportDeclarationNode) {
        if (node.source?.value !== 'lucide-react' || node.importKind === 'type') return
        for (const spec of node.specifiers ?? []) {
          if (spec.type === 'ImportSpecifier' && spec.importKind !== 'type' && spec.local?.name) {
            lucide.add(spec.local.name)
          }
        }
      },
      JSXOpeningElement(node: JSXOpeningElementNode) {
        const elementName = node.name
        if (elementName?.type === 'JSXIdentifier' && elementName.name && lucide.has(elementName.name)) {
          context.report({ node: node as unknown as Rule.Node, messageId: 'useWrapper', data: { name: elementName.name } })
        }
      },
    }
  },
}

// Typography-identity props a role owns. Setting them raw (in `sx`, `styled`, or
// as a `<Typography fontWeight=…>` prop) re-implements what a named role exists
// to provide — pick/extend a role instead. The typography layer (where roles are
// defined) and the theme config are exempt via `files` overrides in the consumer.
const FONT_PROPS = new Set([
  'fontWeight',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textTransform',
])

/**
 * Bans setting typography-identity props (`fontWeight`, `fontFamily`, `fontSize`,
 * …) directly — via an object property (`sx`/`styled`) or a JSX style prop
 * (`<Typography fontWeight="bold">`). Use a named typography role (`StrongValue`,
 * `SectionTitle`, …) so the type scale stays in one place; add a role if none
 * fits. Genuine non-role needs (monospace code, an input's responsive size) take
 * an `eslint-disable` + comment.
 */
const noRawTypographyStyle: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Use a typography role instead of raw font-* style props.' },
    messages: {
      useRole:
        "Don't set `{{name}}` directly — use a typography role (StrongValue, SectionTitle, …) or add one. " +
        'For a genuine non-role need, disable with a comment.',
    },
    schema: [],
  },
  create(context) {
    const flag = (name: string | undefined, node: unknown) => {
      if (typeof name === 'string' && FONT_PROPS.has(name)) {
        context.report({ node: node as Rule.Node, messageId: 'useRole', data: { name } })
      }
    }
    return {
      Property(node: PropertyNode) {
        // An ObjectPattern property is a destructuring *read* (`const { fontSize } = theme…`),
        // not a style being set.
        if (node.computed || node.parent?.type === 'ObjectPattern') return
        const key = node.key
        const name = key?.type === 'Identifier' ? key.name : key?.type === 'Literal' ? String(key.value) : undefined
        flag(name, node)
      },
      JSXAttribute(node: JSXAttributeNode) {
        flag(node.name?.name, node)
      },
    }
  },
}

// Sizes that must land on a whole pixel. Chrome snaps a font's ascent/descent to
// whole pixels, so a fractional size sits visibly off-centre inside a fixed-height
// box (a 10.8px badge count rode 1.4px above its 20px pill) and rasterizes soft.
const PX_SIZE_PROPS = new Set(['fontSize', 'lineHeight', 'height', 'minHeight', 'width', 'minWidth'])
const REM_OR_PX = /^(-?\d*\.?\d+)(rem|px)$/

/**
 * The pixel a literal size resolves to at MUI's 16px `htmlFontSize`, or `null`
 * when it isn't statically resolvable and must be left alone:
 * - `em`/`%`/`calc()`/any expression — relative to a context this rule can't see.
 * - a bare number for anything but `fontSize` — those are MUI idioms, not px:
 *   `lineHeight: 1.35` is a ratio and `width: 0.5` means 50%.
 */
const sizeInPx = (value: unknown, prop: string): number | null => {
  if (typeof value === 'number') return prop === 'fontSize' ? value : null
  if (typeof value !== 'string') return null
  const match = REM_OR_PX.exec(value.trim())
  if (!match) return null
  return match[2] === 'rem' ? Number(match[1]) * 16 : Number(match[1])
}

/**
 * Bans fractional-pixel sizes: a `rem` that isn't a multiple of `1/16`
 * (`0.85rem` = 13.6px), or a fractional `px`/number (`10.8px`, `fontSize: 12.6`).
 *
 * `rem` itself is fine — required, even, so text still answers to the reader's
 * browser font-size. Only *fractional* rem is the problem, and `1/16` steps
 * (`0.8125rem` = 13px) are exactly the whole-pixel ones.
 *
 * This deliberately also fires on lines that disable `no-raw-typography-style`:
 * a size the design system genuinely has to set by hand still has to be whole.
 */
const wholePixelSize: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Keep font/box sizes on whole pixels (rem in 1/16 steps).' },
    messages: {
      fractional:
        '`{{name}}: {{raw}}` is {{px}}px — not a whole pixel. Chrome snaps font metrics to whole ' +
        'pixels, so this sits off-centre in a fixed-height box (badge/chip/button) and renders soft. ' +
        'Use a 1/16 rem step: {{nearest}}.',
    },
    schema: [],
  },
  create(context) {
    const flag = (name: string | undefined, raw: unknown, node: unknown) => {
      if (typeof name !== 'string' || !PX_SIZE_PROPS.has(name)) return
      const px = sizeInPx(raw, name)
      if (px === null || Number.isInteger(px)) return
      context.report({
        node: node as Rule.Node,
        messageId: 'fractional',
        data: {
          name,
          raw: typeof raw === 'string' ? `'${raw}'` : String(raw),
          px: String(px),
          nearest: `'${Math.round(px) / 16}rem'`,
        },
      })
    }
    return {
      Property(node: PropertyNode & { value?: ValueNode }) {
        if (node.computed) return
        const key = node.key
        const name = key?.type === 'Identifier' ? key.name : key?.type === 'Literal' ? String(key.value) : undefined
        flag(name, node.value?.value, node)
      },
      JSXAttribute(node: JSXAttributeNode & { value?: ValueNode }) {
        flag(node.name?.name, node.value?.value, node)
      },
    }
  },
}

const HEX_COLOR = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/
// Hand-written MUI palette CSS variables — a bare `var(--mui-palette-…)` or one
// inside `rgba(var(--mui-palette-…Channel) / …)`. Either way, read it through
// `theme.vars.palette.*` (typed, refactor-safe) instead of the literal var name.
const MUI_PALETTE_VAR = /var\(\s*--mui-palette-/

/**
 * Bans hardcoded color literals — a hex (`#48576D`) or a hand-written MUI palette
 * CSS variable (`var(--mui-palette-common-white)`, `rgba(var(--mui-…-Channel) …)`).
 * Read colors from the theme palette (`theme.vars.palette.*` / `schemePalette`), or
 * compose a translucent one from a channel token (`rgba(<…Channel> / <opacity>)`), so
 * they follow light/dark. Only `theme/palette.ts` (where the literals are *defined*)
 * is exempt via a `files` override.
 */
const noHardcodedColor: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Use theme palette tokens instead of hardcoded color literals.' },
    messages: {
      useToken:
        'Hardcoded color `{{value}}` — read it from the theme palette (schemePalette / theme.vars.palette), ' +
        'or compose it from a channel token (`rgba(<…Channel> / <opacity>)`), so it follows light/dark.',
    },
    schema: [],
  },
  create(context) {
    const check = (raw: string | undefined, node: unknown) => {
      if (typeof raw === 'string' && (HEX_COLOR.test(raw) || MUI_PALETTE_VAR.test(raw))) {
        context.report({ node: node as Rule.Node, messageId: 'useToken', data: { value: raw.trim() } })
      }
    }
    return {
      Literal(node: LiteralNode) {
        if (typeof node.value === 'string') check(node.value, node)
      },
      TemplateElement(node: TemplateElementNode) {
        check(node.value?.raw, node)
      },
    }
  },
}

/**
 * Bans turning a `<MenuItem>` into a link. A bare `href` on a MenuItem renders an
 * inert `<li href>` (the browser ignores `href` on an `<li>`), and a `component`
 * override is the routing hack that papers over it. Navigating menu entries must
 * use `<LinkMenuItem href=… />` (from @ds/ui), which owns the routing via the
 * theme `LinkComponent`. Plain `<MenuItem>` (Select options, `onClick` items) has
 * neither prop, so it's unaffected. `LinkMenuItem` itself (the sanctioned wrapper)
 * is exempted via a `files` override in the consumer config.
 */
const noMenuItemLink: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Use <LinkMenuItem> for navigating menu items, not <MenuItem href/component>.' },
    messages: {
      useLinkMenuItem: 'Ne pas utiliser le MenuItem pour des liens. Il faut utiliser le LinkMenuItem.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node: JSXOpeningElementNode) {
        const name = node.name
        if (name?.type !== 'JSXIdentifier' || name.name !== 'MenuItem') return
        for (const attr of node.attributes ?? []) {
          if (attr.type === 'JSXAttribute' && (attr.name?.name === 'href' || attr.name?.name === 'component')) {
            context.report({ node: attr as unknown as Rule.Node, messageId: 'useLinkMenuItem' })
          }
        }
      },
    }
  },
}

interface RestrictedVariant {
  /** Banned values. Omitted bans the `variant` prop outright. */
  values?: readonly string[]
  /** What carries the look instead — completes "… — {{use}}." */
  use: string
}

/**
 * MUI `variant` props the design system closes off. An entry with no `values`
 * has exactly ONE sanctioned look left, so the prop itself goes: the theme's
 * `defaultProps` sets it and a call site has nothing left to say. An entry with
 * `values` keeps the prop and bans only the off-brand members.
 */
const RESTRICTED_VARIANTS: Record<string, RestrictedVariant> = {
  Alert: { use: 'the theme pins the soft `standard` look, and <Banner> is the public alert surface' },
  Card: { use: 'the MuiCard theme owns the surface (border + soft shadow) in every variant' },
  Divider: { use: 'the design system has one rule style' },
  FormControl: { use: 'fields are outlined everywhere, and the theme sets it' },
  LinearProgress: { values: ['buffer', 'query'], use: 'use `determinate` / `indeterminate`, or <StepLinearProgress>' },
  Paper: { use: 'surfaces are `Card` + `CardContent`, whose theme owns the border and shadow' },
  Select: { use: 'fields are outlined everywhere, and the theme sets it' },
  TextField: { use: 'fields are outlined everywhere, and the theme sets it' },
}

/**
 * Bans off-brand `variant` values, and — where only one sanctioned look remains
 * — the `variant` prop itself. A variant is a *look*, and looks belong to the
 * theme: `<Card variant="outlined">` and `<TextField variant="filled">` are a
 * call site re-deciding something the design system already decided once.
 *
 * Only JSX attributes are flagged, never object properties, so the theme's own
 * `defaultProps: { variant: … }` (which is where the look is *set*) and unrelated
 * `variant` keys (`BUTTON_LOOK`) are untouched. A value passed as an expression
 * can't be read, so value-level bans catch string literals only; a whole-prop ban
 * fires either way.
 */
const noRestrictedVariant: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Keep component looks on the theme instead of a call-site `variant`.' },
    messages: {
      noProp: 'Do not set `variant` on <{{name}}> — {{use}}. Remove the prop.',
      badValue: '`variant="{{value}}"` is off-brand on <{{name}}> — {{use}}.',
    },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node: JSXAttributeNode & { value?: ValueNode; parent?: JSXOpeningElementNode }) {
        if (node.name?.name !== 'variant') return
        const element = node.parent?.name
        if (element?.type !== 'JSXIdentifier' || !element.name) return
        const restricted = RESTRICTED_VARIANTS[element.name]
        if (!restricted) return
        const data = { name: element.name, use: restricted.use }
        if (!restricted.values) {
          context.report({ node: node as unknown as Rule.Node, messageId: 'noProp', data })
          return
        }
        const value = node.value?.value
        if (typeof value === 'string' && restricted.values.includes(value)) {
          context.report({ node: node as unknown as Rule.Node, messageId: 'badValue', data: { ...data, value } })
        }
      },
    }
  },
}

/**
 * Bans a call-site surface depth — the `elevation` prop, and a literal `boxShadow`
 * value that re-picks one by hand.
 *
 * Like `variant`, a depth is a *look*, and the theme already owns it: `MuiCard`
 * pins the border + soft shadow, the `MuiPaper` rule flattens a nested surface on
 * its own (so a card inside a card recedes without being told), and `hoverLift`
 * already rides any card holding a `CardActionArea`. `elevation={3}` or
 * `boxShadow: 3` opts one surface out of that stacking and lands it at a depth
 * nothing else on the page uses.
 *
 * `elevation` is flagged as a JSX attribute only, never as an object property, so
 * the theme's own `defaultProps: { elevation: 0 }` — which is where the depth is
 * *set* — is untouched, as is a `PaperProps`-style options object.
 *
 * `boxShadow` is flagged only when its value is a *literal*: a scale index
 * (`boxShadow: 3`) or a hand-written shadow string. `theme.shadows[n]` and a
 * template literal composing one (an inset accent rail, a focus ring over a
 * palette token) read from the theme, so they pass. `'none'` passes too — removing
 * a shadow is how a nested surface flattens, not a new depth. The theme layer,
 * which *defines* the shadows, is exempt via a `files` override in the consumer.
 */
const noSurfaceElevation: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Let the theme own surface depth instead of a call-site elevation/box-shadow.' },
    messages: {
      noProp:
        'Do not set `elevation` on <{{name}}> — the theme owns surface depth (MuiCard pins the shadow, ' +
        'MuiPaper flattens a nested surface automatically). Remove the prop.',
      literalShadow:
        '`boxShadow: {{value}}` picks a depth by hand — read it from the theme (`theme.shadows[n]`), or ' +
        'drop it: a nested surface already flattens itself, and a card with a CardActionArea already ' +
        'gets `hoverLift`. `boxShadow: \'none\'` is the one literal that stays.',
    },
    schema: [],
  },
  create(context) {
    // A shadow value that re-picks a depth: the sx scale index (`3`), or a
    // hand-written CSS shadow. `'none'` is a removal, not a depth.
    const isLiteralShadow = (value: unknown) =>
      typeof value === 'number' || (typeof value === 'string' && value.trim() !== 'none')
    return {
      JSXAttribute(node: JSXAttributeNode & { value?: ValueNode; parent?: JSXOpeningElementNode }) {
        if (node.name?.name === 'boxShadow') {
          if (isLiteralShadow(node.value?.value)) {
            context.report({
              node: node as unknown as Rule.Node,
              messageId: 'literalShadow',
              data: { value: String(node.value?.value) },
            })
          }
          return
        }
        if (node.name?.name !== 'elevation') return
        const element = node.parent?.name
        if (element?.type !== 'JSXIdentifier' || !element.name) return
        context.report({
          node: node as unknown as Rule.Node,
          messageId: 'noProp',
          data: { name: element.name },
        })
      },
      Property(node: PropertyNode & { value?: ValueNode }) {
        // A destructuring *read* isn't a shadow being set.
        if (node.computed || node.parent?.type === 'ObjectPattern') return
        const key = node.key
        const name = key?.type === 'Identifier' ? key.name : key?.type === 'Literal' ? String(key.value) : undefined
        if (name !== 'boxShadow') return
        // Only a bare literal. `theme.shadows[n]` and template literals composing a
        // token are expressions, which carry no `value` — those read from the theme.
        if (node.value?.type !== 'Literal' || !isLiteralShadow(node.value.value)) return
        context.report({
          node: node as Rule.Node,
          messageId: 'literalShadow',
          data: { value: JSON.stringify(node.value.value) },
        })
      },
    }
  },
}

// MUI's `colorManipulator` helpers, re-exported from `@mui/material`,
// `@mui/material/styles` and `@mui/system`.
const COLOR_MANIPULATORS = new Set([
  'alpha',
  'blend',
  'darken',
  'lighten',
  'emphasize',
  'colorChannel',
  'decomposeColor',
  'recomposeColor',
  'hexToRgb',
  'rgbToHex',
  'hslToRgb',
  'getContrastRatio',
  'getLuminance',
  'private_safeAlpha',
  'private_safeDarken',
  'private_safeLighten',
  'private_safeEmphasize',
  'private_safeColorChannel',
])

/**
 * Bans MUI's color-manipulation helpers (`alpha()`, `darken()`, `lighten()`, …).
 * They have the same problem as a hex literal: each one parses a *concrete* color
 * and returns another concrete color, so the result is frozen to whichever scheme
 * was baked in — it never switches in dark mode. They also can't parse the
 * `var(--mui-palette-…)` tokens the design-system theme exposes (they throw), which
 * is why reaching for them usually drags a raw `theme.palette.*` read along too.
 *
 * Instead read a ready-made token from the palette, or compose a translucent color
 * from a channel token: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`.
 * Only `theme/palette.ts` (which *defines* the alpha tokens) is exempt via a `files`
 * override. Reported at the call site; only names imported from `@mui/*` are flagged,
 * so a same-named local helper is left alone.
 */
const noColorManipulation: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Use theme palette tokens instead of MUI color-manipulation helpers.' },
    messages: {
      useToken:
        '`{{name}}()` derives its result from a literal color, so it is stuck on one scheme — ' +
        'read a token from the palette (schemePalette / theme.vars.palette), or compose one from a ' +
        'channel token (`rgba(<…Channel> / <opacity>)`). Add the token to theme/palette.ts if none fits.',
    },
    schema: [],
  },
  create(context) {
    const manipulators = new Set<string>()
    return {
      ImportDeclaration(node: ImportDeclarationNode) {
        const source = node.source?.value
        if (typeof source !== 'string' || !source.startsWith('@mui/') || node.importKind === 'type') return
        for (const spec of node.specifiers ?? []) {
          if (spec.type !== 'ImportSpecifier' || spec.importKind === 'type') continue
          if (spec.local?.name && COLOR_MANIPULATORS.has(spec.imported?.name ?? '')) {
            manipulators.add(spec.local.name)
          }
        }
      },
      CallExpression(node: CallExpressionNode) {
        const callee = node.callee
        if (callee?.type === 'Identifier' && callee.name && manipulators.has(callee.name)) {
          context.report({ node: node as unknown as Rule.Node, messageId: 'useToken', data: { name: callee.name } })
        }
      },
    }
  },
}

const dsUiPlugin: ESLint.Plugin = {
  rules: {
    'no-lucide-jsx': noLucideJsx,
    'no-raw-typography-style': noRawTypographyStyle,
    'whole-pixel-size': wholePixelSize,
    'no-hardcoded-color': noHardcodedColor,
    'no-menuitem-link': noMenuItemLink,
    'no-restricted-variant': noRestrictedVariant,
    'no-surface-elevation': noSurfaceElevation,
    'no-color-manipulation': noColorManipulation,
  },
}

/**
 * Shared ESLint rules for apps built on `@ds/ui`'s design-system theme.
 *
 * Add to your flat config alongside `@ds/core`'s `reactEslintConfig`:
 * @example
 * import { reactEslintConfig } from '@ds/core/eslint'
 * import { muiEslintConfig } from '@ds/ui/eslint'
 * export default defineConfig(reactEslintConfig, muiEslintConfig, { ... })
 */
export const muiEslintConfig = defineConfig({
  name: '@ds/ui/design-system',
  files: ['**/*.{ts,tsx}'],
  plugins: { '@ds/ui': dsUiPlugin },
  rules: {
    '@ds/ui/no-lucide-jsx': 'error',
    // Navigating menu entries must be `<LinkMenuItem>` (from @ds/ui), which owns
    // routing via the theme LinkComponent. A bare `href` on a MenuItem is an inert
    // `<li href>`, and a `component` override just hides the routing hack. The
    // LinkMenuItem wrapper itself is exempted via a `files` override in the consumer.
    '@ds/ui/no-menuitem-link': 'error',
    // Font-identity props belong to a typography role, not raw `sx`/`styled`. The
    // few genuinely component-intrinsic cases (a <kbd> cap, a contentEditable
    // surface, button-chrome textTransform) carry a scoped eslint-disable + reason.
    '@ds/ui/no-raw-typography-style': 'error',
    // Where a size IS set by hand (the theme, a role, an escaped intrinsic metric),
    // it must land on a whole pixel — `rem` is fine, fractional rem is not.
    '@ds/ui/whole-pixel-size': 'error',
    '@ds/ui/no-hardcoded-color': 'error',
    // A `variant` is a look, and looks live in the theme. Where a component has one
    // sanctioned look left, the prop itself is banned; elsewhere only the off-brand
    // values are.
    '@ds/ui/no-restricted-variant': 'error',
    // An elevation is a look too. The theme pins each surface's shadow and recedes a
    // nested one automatically, so a call-site `elevation` only breaks that stacking.
    '@ds/ui/no-surface-elevation': 'error',
    // `alpha()` & friends are color literals in function form — same problem, same
    // fix (a palette token / a channel-token rgba()).
    '@ds/ui/no-color-manipulation': 'error',
    // The design-system theme runs with `cssVariables` on, so colors MUST be read
    // as `theme.vars.palette.*` (a CSS variable that follows light/dark). Bare
    // `theme.palette.*` resolves to a static default-(light)-scheme literal at build
    // time and never switches in dark mode. Fires anywhere the expression appears —
    // styleOverrides, `sx={(theme) => …}`, `styled(...)(({ theme }) => …)`.
    'no-restricted-properties': [
      'error',
      {
        object: 'theme',
        property: 'palette',
        message:
          'Use theme.vars.palette so colors follow light/dark (cssVariables is on). ' +
          'Bare theme.palette bakes in the static default-scheme value. ' +
          'A scheme-invariant read (theme.palette.mode, an action opacity scalar) needs ' +
          'an eslint-disable + comment.',
      },
      // This code is bundled by Vite, where `process` is not defined in the browser —
      // a `process.env.X` check is `undefined` at runtime (or throws), so dev/prod
      // branches silently misbehave. Read build env from `import.meta.env` (a
      // `VITE_`-prefixed var) instead.
      {
        object: 'process',
        property: 'env',
        message:
          'Never read process.env — this code is bundled by Vite, where `process` is not defined. ' +
          'Use import.meta.env instead (e.g. a VITE_-prefixed var).',
      },
    ],
    // Never render raw MUI `Typography` — use a named typography role (PageTitle,
    // SectionTitle, FieldValue, …) from the closed roster, or add one if none fits.
    // Banning the import bans the usage (you can't render what you can't import).
    // Kept on core `no-restricted-imports` (separate from the 'error' Form/Dialog
    // bans below) so the Typography ban stays independently maintainable.
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: '@mui/material',
            importNames: ['Typography'],
            message:
              'Use a typography role (PageTitle, SectionTitle, FieldValue, …) from @ds/ui, not raw <Typography>. Add a role to the roster if none fits.',
          },
          {
            name: '@mui/material/Typography',
            message:
              'Use a typography role (PageTitle, SectionTitle, FieldValue, …) from @ds/ui, not raw <Typography>. Add a role to the roster if none fits.',
          },
        ],
      },
    ],
    // Hard bans (separate rule so they keep 'error' severity, independent of the
    // 'warn' typography migration above). Banning the import bans the usage — you
    // can't call/render what you can't import. The one legit caller of each API
    // (FormContainer for useForm, DialogHost for <Dialog>) is exempted by `files`
    // overrides in the consumer's eslint.config; test harnesses are exempt too.
    '@typescript-eslint/no-restricted-imports': [
      'error',
      {
        paths: [
          // Never call `useForm` directly — render a `<FormContainer>` (from @ds/ui),
          // which owns the useForm instance, FormProvider, validation, and
          // submit/error handling. Reach form state via `useFormContainerContext`.
          {
            name: 'react-hook-form',
            importNames: ['useForm'],
            message:
              'Do not call useForm directly — render a <FormContainer> (from @ds/ui) and read form state via useFormContainerContext. FormContainer owns the useForm instance.',
          },
          // Never render a raw MUI `<Button>` — use `<ActionButton>` from @ds/ui
          // and pick a `tone` (default | destructive | warning | success) and an
          // `emphasis` (principal | normal). The mapper owns variant+color, so
          // looks stay on-brand and enforced; you can't assemble an off-brand
          // combination. Add a tone to the closed union if none fits.
          {
            name: '@mui/material',
            importNames: ['Button'],
            message:
              'Do not render raw <Button> — use <ActionButton tone=… emphasis=… /> from @ds/ui (the tone+emphasis own variant+color).',
          },
          {
            name: '@mui/material/Button',
            message:
              'Do not render raw <Button> — use <ActionButton tone=… emphasis=… /> from @ds/ui.',
          },
          // Never render a raw MUI `<MenuItem>` — use `<ActionMenuItem>` from @ds/ui
          // for every menu entry (Select option, onClick action, or link). It's a
          // pass-through except it routes an `href` via the theme LinkComponent, so
          // `<MenuItem>` never has to be reached for. `ActionMenuItem` itself (the one
          // wrapper) is exempted via a `files` override in the consumer config.
          {
            name: '@mui/material',
            importNames: ['MenuItem'],
            message:
              'Do not render raw <MenuItem> — use <ActionMenuItem> from @ds/ui (Select option, onClick action, or href link).',
          },
          {
            name: '@mui/material/MenuItem',
            message: 'Do not render raw <MenuItem> — use <ActionMenuItem> from @ds/ui.',
          },
          // Never render a MUI `<Dialog>` as JSX — open dialogs via the `useDialog`
          // family (useDialog / useFormDialog / useConfirmDialog / useSearchDialog)
          // from @ds/ui. A single DialogHost renders the actual <Dialog>.
          {
            name: '@mui/material',
            importNames: ['Dialog'],
            message:
              'Do not render <Dialog> as JSX — open dialogs with useDialog / useFormDialog / useConfirmDialog (from @ds/ui). The DialogHost renders the real <Dialog>.',
          },
          {
            name: '@mui/material/Dialog',
            message:
              'Do not render <Dialog> as JSX — open dialogs with useDialog / useFormDialog / useConfirmDialog (from @ds/ui). The DialogHost renders the real <Dialog>.',
          },
          // Never render a raw MUI `<Alert>`/`<AlertTitle>` — use `<Banner>` (from
          // @ds/ui), which locks the soft design-system look and exposes a `title`
          // prop. For transient toasts use the `useSnackbar` service instead.
          {
            name: '@mui/material',
            importNames: ['Alert', 'AlertTitle'],
            message:
              'Do not render raw <Alert>/<AlertTitle> — use <Banner> (from @ds/ui) for inline status, or useSnackbar for toasts. Pass a heading via Banner’s `title` prop.',
          },
          {
            name: '@mui/material/Alert',
            message:
              'Do not render raw <Alert> — use <Banner> (from @ds/ui) for inline status, or useSnackbar for toasts.',
          },
          {
            name: '@mui/material/AlertTitle',
            message: 'Do not render raw <AlertTitle> — pass a heading via <Banner>’s `title` prop (from @ds/ui).',
          },
          // Never render a raw MUI `<Snackbar>` — fire toasts through the `useSnackbar`
          // service (from @ds/ui). A single SnackbarProvider renders the real
          // `<Snackbar>`, so toasts stack/queue and look consistent app-wide.
          {
            name: '@mui/material',
            importNames: ['Snackbar', 'SnackbarContent'],
            message:
              'Do not render <Snackbar> directly — fire toasts via the useSnackbar service (from @ds/ui). The SnackbarProvider renders the real <Snackbar>.',
          },
          {
            name: '@mui/material/Snackbar',
            message:
              'Do not render <Snackbar> directly — fire toasts via the useSnackbar service (from @ds/ui). The SnackbarProvider renders the real <Snackbar>.',
          },
          {
            name: '@mui/material/SnackbarContent',
            message:
              'Do not render <SnackbarContent> directly — fire toasts via the useSnackbar service (from @ds/ui).',
          },
          // Never render a raw MUI `<Paper>` — use `<Card>` + `<CardContent>`, which
          // carry the design system's unified surface padding and elevation. A bare
          // `<Paper>` has neither, so surfaces drift apart page by page.
          {
            name: '@mui/material',
            importNames: ['Paper'],
            message:
              'Do not render raw <Paper> — use <Card> + <CardContent> (from @mui/material) for a surface, so padding and elevation stay unified.',
          },
          {
            name: '@mui/material/Paper',
            message: 'Do not render raw <Paper> — use <Card> + <CardContent> for a surface.',
          },
          // Components the design system has no look for. Each brings its own variant
          // set and would have to be themed from scratch to sit beside the rest, so the
          // door stays shut until one is actually needed: buttons are <ActionButton>,
          // paging is <DataGridPager>. Only the barrel is listed — nothing imports these
          // today, so the deep paths aren't a bypass anyone is walking.
          {
            name: '@mui/material',
            importNames: ['Fab', 'Pagination', 'PaginationItem', 'ImageList', 'AvatarGroup', 'SpeedDial'],
            message:
              'This component is not part of the design system — it has no theme and no sanctioned look. Use <ActionButton> for actions and <DataGridPager> for paging, or add the component to @ds/ui first.',
          },
          // Never import react-router's `Link`/`NavLink` to pass as `component` to a
          // MUI control. The design-system theme already registers a `LinkComponent`
          // on MuiLink/MuiButton/MuiTab/MuiListItemButton that maps `href` to the
          // router — so `<Link href="/x">` (from @mui/material) routes client-side
          // with no `component={RouterLink}`. The theme's `LinkComponent` is the one
          // wrapper allowed to import it (exempted via a `files` override).
          {
            name: 'react-router-dom',
            importNames: ['Link', 'NavLink'],
            message:
              "Don't pass react-router's <Link> via `component=` — the theme maps MUI <Link href=…> (and Button/Tab/ListItemButton) to the router. Use <Link href=…> from @mui/material.",
          },
        ],
      },
    ],
  },
})
