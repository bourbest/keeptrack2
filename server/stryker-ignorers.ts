// Stryker ignorer `log`: no mutant inside a Pino call (`<x>.log.info(…)`, `.warn`, `.error`…). A log line is not a
// behaviour the tests check. Shaped as `declareValuePlugin(PluginKind.Ignore, …)` without @stryker-mutator/api.

/** The part of a Babel node the ignorer reads. */
interface Node {
  type: string
  callee?: Node
  object?: Node
  property?: { name?: string }
}

const levels = new Set(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])

const isLogCall = ({ type, callee }: Node) =>
  type === 'CallExpression' &&
  callee?.type === 'MemberExpression' &&
  levels.has(callee.property?.name ?? '') &&
  callee.object?.type === 'MemberExpression' &&
  callee.object.property?.name === 'log'

export const strykerPlugins = [
  {
    kind: 'Ignore',
    name: 'log',
    value: {
      shouldIgnore: (path: { node: Node }) => (isLogCall(path.node) ? 'Log line: not a tested behaviour' : undefined),
    },
  },
]
