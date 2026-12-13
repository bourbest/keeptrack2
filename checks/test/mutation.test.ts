import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import {
  changedLines,
  hash,
  inMutateScope,
  isClean,
  mutatePatterns,
  mutatedSources,
  packageOf,
  parseCleanList,
  ratchetFindings,
  sealedSource,
  selectTestFiles,
  staleReason,
  supportHash,
  testFilesOf,
  type Blob,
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
  /** A fake blob id: git's would differ by content the same way. */
  const blobOf =
    (r: Read): Blob =>
    (file) => {
      const text = r(file)
      return text === null ? null : `blob:${text}`
    }
  const read: Read = (file) => files[file] ?? null
  const changed =
    (file: string, text: string): Read =>
    (f) =>
      f === file ? text : read(f)
  const support = supportHash(server, Object.keys(files), read, '10.1.1')
  const context = (r: Read, s = support) => ({ read: r, blob: blobOf(r), support: s })
  const seal = { source: 'blob:a', tests: { 'server/src/a.test.ts': hash('test') }, support, remaining: 0 }

  it('holds for the same source, tests and support', () => {
    assert.equal(staleReason('server/src/a.ts', seal, { ...context(read), clean: true }), null)
  })

  it('goes stale on a changed source, killing test, support or Stryker version', () => {
    const options = (r: Read) => ({ ...context(r), clean: false })
    assert.equal(staleReason('server/src/a.ts', undefined, options(read)), 'never sealed')
    assert.equal(staleReason('server/src/a.ts', seal, options(changed('server/src/a.ts', 'b'))), 'source changed')
    assert.match(
      staleReason('server/src/a.ts', seal, options(changed('server/src/a.test.ts', 'x'))) ?? '',
      /a\.test\.ts/,
    )
    const helper = changed('server/src/testing/app.ts', 'other')
    const newSupport = supportHash(server, Object.keys(files), helper, '10.1.1')
    assert.match(
      staleReason('server/src/a.ts', seal, { ...context(helper, newSupport), clean: false }) ?? '',
      /support/,
    )
    const version = supportHash(server, Object.keys(files), read, '10.2.0')
    assert.match(staleReason('server/src/a.ts', seal, { ...context(read, version), clean: false }) ?? '', /version/)
  })

  it('accepts mutants left outside a clean layer, not inside one', () => {
    const left = { ...seal, remaining: 2 }
    assert.equal(staleReason('server/src/a.ts', left, { ...context(read), clean: false }), null)
    assert.match(staleReason('server/src/a.ts', left, { ...context(read), clean: true }) ?? '', /2 mutant/)
  })

  it('gives the sealed blob to diff against when the source alone changed, with no mutant left', () => {
    const edited = changed('server/src/a.ts', 'b')
    assert.equal(sealedSource('server/src/a.ts', seal, context(edited)), 'blob:a')
    assert.equal(sealedSource('server/src/a.ts', seal, context(read)), null)
    assert.equal(sealedSource('server/src/a.ts', undefined, context(edited)), null)
    assert.equal(sealedSource('server/src/a.ts', { ...seal, remaining: 1 }, context(edited)), null)
    const testEdited: Read = (f) => (f === 'server/src/a.test.ts' ? 'x' : edited(f))
    assert.equal(sealedSource('server/src/a.ts', seal, context(testEdited)), null)
    assert.equal(sealedSource('server/src/a.ts', seal, context(edited, 'other support')), null)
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

  it('runs the tests behind the seals and those changed since the base, every test for a source without any', () => {
    const seals = {
      'a.ts': { ...seal, tests: { 'a.test.ts': '1', 'shared.test.ts': '2' } },
      'b.ts': { ...seal, tests: { 'shared.test.ts': '2' } },
      'c.ts': { ...seal, tests: {} },
    }
    assert.deepEqual(selectTestFiles(['a.ts', 'b.ts'], seals, ['new.test.ts']), [
      'a.test.ts',
      'new.test.ts',
      'shared.test.ts',
    ])
    assert.equal(selectTestFiles(['a.ts', 'c.ts'], seals, []), null)
    assert.equal(selectTestFiles(['never-sealed.ts'], seals, []), null)
  })
})

describe('changed declarations', () => {
  it('takes the new side of each hunk, merging adjacent ones', () => {
    const diff = [
      '--- a/x.ts',
      '+++ b/x.ts',
      '@@ -1,3 +1,4 @@ import',
      '@@ -10,2 +11,3 @@ export const a',
      '@@ -20 +22 @@ export const b',
      '@@ -40,5 +40,0 @@ export const c',
    ].join('\n')
    assert.deepEqual(changedLines(diff), [
      [1, 4],
      [11, 13],
      [22, 22],
    ])
  })

  it('mutates all of a new file, nothing for a pure deletion', () => {
    assert.equal(changedLines('--- /dev/null\n+++ b/x.ts\n@@ -0,0 +1,5 @@\n'), null)
    assert.deepEqual(changedLines('--- a/x.ts\n+++ b/x.ts\n@@ -3,4 +2,0 @@\n'), [])
  })

  it('gives Stryker one pattern per range, the file alone for all of it', () => {
    assert.deepEqual(mutatePatterns('src/a.ts', null), ['src/a.ts'])
    assert.deepEqual(
      mutatePatterns('src/a.ts', [
        [1, 4],
        [11, 13],
      ]),
      ['src/a.ts:1-4', 'src/a.ts:11-13'],
    )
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
