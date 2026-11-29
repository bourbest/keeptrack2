import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import {
  hash,
  inMutateScope,
  isClean,
  mutatedSources,
  packageOf,
  parseCleanList,
  ratchetFindings,
  staleReason,
  supportHash,
  testFilesOf,
  type Mutant,
  type Read,
} from '../lib/mutation.ts'

const server = packageOf('server/')
const web = packageOf('src/')

describe('scope', () => {
  const mutate = ['src/**/*.ts', '!src/**/*.test.ts', '!src/theme/**', 'src/theme/print-color-scheme.ts']

  it('applies the patterns in order, a later one adding back what a negation removed', () => {
    assert.equal(inMutateScope('src/api/http.ts', mutate), true)
    assert.equal(inMutateScope('src/api/http.test.ts', mutate), false)
    assert.equal(inMutateScope('src/theme/palette.ts', mutate), false)
    assert.equal(inMutateScope('src/theme/print-color-scheme.ts', mutate), true)
    assert.equal(inMutateScope('tests/e2e/a.ts', mutate), false)
  })

  it('finds the package of a repo path, the root being the frontend', () => {
    assert.equal(packageOf('server/src/app.ts').name, 'server')
    assert.equal(packageOf('shared/src/roles.ts').name, 'shared')
    assert.equal(packageOf('src/api/http.ts').name, 'web')
  })

  it('matches each package against its own config, with package-relative patterns', () => {
    const configs = { server: ['src/**/*.ts'], shared: ['src/**/*.ts'], web: ['src/**/*.ts'] }
    const byPackage = mutatedSources(['server/src/app.ts', 'src/api/http.ts', 'server/scripts/x.ts'], (p) => ({
      mutate: configs[p.name],
    }))
    assert.deepEqual(byPackage.get(server), ['server/src/app.ts'])
    assert.deepEqual(byPackage.get(web), ['src/api/http.ts'])
  })
})

describe('clean layers', () => {
  it('reads one glob per line, without comments and blank lines', () => {
    assert.deepEqual(parseCleanList('# comment\n\nshared/src/**\r\n  server/src/db/** \n'), [
      'shared/src/**',
      'server/src/db/**',
    ])
  })

  it('puts a file in a layer by glob', () => {
    assert.equal(isClean('shared/src/roles.ts', ['shared/src/**']), true)
    assert.equal(isClean('server/src/roles.ts', ['shared/src/**']), false)
  })
})

describe('seals', () => {
  const files: Record<string, string> = {
    'server/src/a.ts': 'a',
    'server/src/a.test.ts': 'test',
    'server/src/testing/app.ts': 'helper',
  }
  const read: Read = (file) => files[file] ?? null
  const support = supportHash(server, Object.keys(files), read, '10.1.1')
  const seal = { source: hash('a'), tests: { 'server/src/a.test.ts': hash('test') }, support, remaining: 0 }

  it('holds for the same source, tests and support', () => {
    assert.equal(staleReason('server/src/a.ts', seal, { read, support, clean: true }), null)
  })

  it('ignores line endings', () => {
    const crlf: Read = (file) => (file === 'server/src/a.ts' ? 'a\r\n' : read(file))
    const lf = { ...seal, source: hash('a\n') }
    assert.equal(staleReason('server/src/a.ts', lf, { read: crlf, support, clean: true }), null)
  })

  it('goes stale on a changed source, killing test, support or Stryker version', () => {
    const changed =
      (file: string, text: string): Read =>
      (f) =>
        f === file ? text : read(f)
    assert.equal(staleReason('server/src/a.ts', undefined, { read, support, clean: false }), 'never sealed')
    const options = (r: Read) => ({ read: r, support, clean: false })
    assert.equal(staleReason('server/src/a.ts', seal, options(changed('server/src/a.ts', 'b'))), 'source changed')
    assert.match(
      staleReason('server/src/a.ts', seal, options(changed('server/src/a.test.ts', 'x'))) ?? '',
      /a\.test\.ts/,
    )
    const helper = changed('server/src/testing/app.ts', 'other')
    const newSupport = supportHash(server, Object.keys(files), helper, '10.1.1')
    assert.match(
      staleReason('server/src/a.ts', seal, { read: helper, support: newSupport, clean: false }) ?? '',
      /support/,
    )
    const version = supportHash(server, Object.keys(files), read, '10.2.0')
    assert.match(staleReason('server/src/a.ts', seal, { read, support: version, clean: false }) ?? '', /version/)
  })

  it('accepts mutants left outside a clean layer, not inside one', () => {
    const left = { ...seal, remaining: 2 }
    assert.equal(staleReason('server/src/a.ts', left, { read, support, clean: false }), null)
    assert.match(staleReason('server/src/a.ts', left, { read, support, clean: true }) ?? '', /2 mutant/)
  })

  it('rests on the tests that killed a mutant, and those covering a timeout', () => {
    const byId = new Map([
      ['1', 'a.test.ts'],
      ['2', 'b.test.ts'],
      ['3', 'c.test.ts'],
      ['4', 'd.test.ts'],
    ])
    const mutants: Pick<Mutant, 'status' | 'killedBy' | 'coveredBy'>[] = [
      { status: 'Killed', killedBy: ['1'], coveredBy: ['1', '2'] },
      { status: 'Timeout', coveredBy: ['3'] },
      { status: 'Survived', coveredBy: ['4'] },
      { status: 'NoCoverage', coveredBy: [] },
    ]
    assert.deepEqual(testFilesOf(mutants, byId), ['a.test.ts', 'c.test.ts'])
  })
})

describe('ratchet', () => {
  const config = (extra: Record<string, unknown> = {}) =>
    JSON.stringify({ testRunner: 'vitest', mutate: ['src/**/*.ts'], ...extra })
  const findings = ({
    added = new Map<string, string[]>(),
    before = {},
    after = {},
  }: {
    added?: Map<string, string[]>
    before?: Record<string, string>
    after?: Record<string, string>
  }) =>
    ratchetFindings({
      added,
      changed: [...new Set([...Object.keys(before), ...Object.keys(after)])],
      before: (f) => before[f] ?? null,
      after: (f) => after[f] ?? null,
    })

  it('refuses an added Stryker disable comment', () => {
    const added = new Map([['src/a.ts', ['  // Stryker disable next-line all', 'const a = 1']]])
    assert.equal(findings({ added }).length, 1)
  })

  it('refuses a change of what is mutated, not of how', () => {
    const file = 'server/stryker.config.json'
    assert.deepEqual(findings({ before: { [file]: config() }, after: { [file]: config({ timeoutMS: 10000 }) } }), [])
    assert.deepEqual(findings({ before: { [file]: config() }, after: { [file]: config({ ignorers: ['x'] }) } }), [
      'server/stryker.config.json: changes "ignorers"',
    ])
    assert.equal(findings({ before: { [file]: config() }, after: { [file]: config({ mutate: [] }) } }).length, 1)
    const ignorers = { 'server/stryker-ignorers.ts': 'x' }
    assert.equal(findings({ before: ignorers, after: { 'server/stryker-ignorers.ts': 'y' } }).length, 1)
  })

  it('refuses dropping a clean layer, not adding one', () => {
    const list = 'checks/mutation-clean.txt'
    assert.deepEqual(
      findings({ before: { [list]: 'shared/src/**' }, after: { [list]: 'shared/src/**\nsrc/x/**' } }),
      [],
    )
    assert.deepEqual(findings({ before: { [list]: 'shared/src/**\nsrc/x/**' }, after: { [list]: 'src/x/**' } }), [
      'checks/mutation-clean.txt: drops the clean layer shared/src/**',
    ])
  })
})
