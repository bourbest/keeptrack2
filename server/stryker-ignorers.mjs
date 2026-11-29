// Stryker ignorer `log`: no mutant inside a Pino call (`<x>.log.info(…)`, `.warn`, `.error`…). A log line is not a
// behaviour the tests check. Shaped as `declareValuePlugin(PluginKind.Ignore, …)` without @stryker-mutator/api.
const levels = new Set(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])

const isLogCall = ({ type, callee }) =>
  type === 'CallExpression' &&
  callee.type === 'MemberExpression' &&
  levels.has(callee.property.name) &&
  callee.object.type === 'MemberExpression' &&
  callee.object.property.name === 'log'

export const strykerPlugins = [
  {
    kind: 'Ignore',
    name: 'log',
    value: { shouldIgnore: (path) => (isLogCall(path.node) ? 'Log line: not a tested behaviour' : undefined) },
  },
]
