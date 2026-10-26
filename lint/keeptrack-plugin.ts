// Local oxlint JS plugin (ESLint plugin shape). oxlint has no no-restricted-syntax.

interface JsxAttribute {
  type: string
  name?: { name?: string }
  value?: { type: string; value?: unknown } | null
}

interface JsxNode {
  type: string
  parent?: JsxNode
  openingElement?: { name: { type: string; name?: string }; attributes: JsxAttribute[] }
  children?: JsxNode[]
  value?: string
}

interface RuleContext {
  report: (descriptor: { node: JsxNode; message: string }) => void
}

const elementName = (node: JsxNode) =>
  node.openingElement?.name.type === 'JSXIdentifier' ? node.openingElement.name.name : undefined

const attribute = (node: JsxNode, name: string) =>
  node.openingElement?.attributes.find(
    (candidate) => candidate.type === 'JSXAttribute' && candidate.name?.name === name,
  )

const buttons = new Set(['Button', 'IconButton'])

const noSpinnerInButton = {
  meta: { type: 'problem' },
  create: (context: RuleContext) => ({
    JSXElement: (node: JsxNode) => {
      if (elementName(node) !== 'CircularProgress') return
      for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
        if (ancestor.type === 'JSXElement' && buttons.has(elementName(ancestor) ?? '')) {
          context.report({
            node,
            message: 'Use the built-in `loading` prop instead of a CircularProgress inside a Button/IconButton.',
          })
          return
        }
      }
    },
  }),
}

// The theme's defaults (src/theme/components.ts), repeated for nothing.
const noThemeDefaultProp = {
  meta: { type: 'suggestion' },
  create: (context: RuleContext) => ({
    JSXElement: (node: JsxNode) => {
      const name = elementName(node) ?? ''
      if (/^(TextField|Controlled\w+)$/.test(name) && attribute(node, 'fullWidth')?.value === null) {
        context.report({ node, message: `\`fullWidth\` is the theme's default for ${name}: remove it.` })
      }
      const size = attribute(node, 'size')?.value
      if (name === 'Table' && size?.type === 'Literal' && size.value === 'small') {
        context.report({ node, message: '`size="small"` is the theme\'s default for Table: remove it.' })
      }
    },
  }),
}

const preferTooltipIconButton = {
  meta: { type: 'suggestion' },
  create: (context: RuleContext) => ({
    JSXElement: (node: JsxNode) => {
      if (elementName(node) !== 'Tooltip') return
      const children = (node.children ?? []).filter((child) => child.type !== 'JSXText' || child.value?.trim())
      // Directly, or in the `<span>` that keeps a disabled button's tooltip.
      const child = children.length === 1 && elementName(children[0]) === 'span' ? children[0].children : children
      const elements = (child ?? []).filter((candidate) => candidate.type === 'JSXElement')
      if (elements.length === 1 && elementName(elements[0]) === 'IconButton') {
        context.report({ node, message: 'Use TooltipIconButton (src/components/Layout/TooltipIconButton.tsx).' })
      }
    },
  }),
}

export default {
  meta: { name: 'keeptrack' },
  rules: {
    'no-spinner-in-button': noSpinnerInButton,
    'no-theme-default-prop': noThemeDefaultProp,
    'prefer-tooltip-icon-button': preferTooltipIconButton,
  },
}
