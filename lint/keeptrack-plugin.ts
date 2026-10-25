// Local oxlint JS plugin (ESLint plugin shape). oxlint has no no-restricted-syntax.

interface JsxNode {
  type: string
  parent?: JsxNode
  openingElement?: { name: { type: string; name?: string } }
}

interface RuleContext {
  report: (descriptor: { node: JsxNode; message: string }) => void
}

const elementName = (node: JsxNode) =>
  node.openingElement?.name.type === 'JSXIdentifier' ? node.openingElement.name.name : undefined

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

export default {
  meta: { name: 'keeptrack' },
  rules: { 'no-spinner-in-button': noSpinnerInButton },
}
