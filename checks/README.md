# Checks

## Mutation testing

StrykerJS (`stryker.config.json` of the root, `shared/` and `server/`) changes the code one small edit at a time (a
mutant: `>` for `>=`, an emptied string, a removed call) and runs the package's vitest tests. A test that fails
**kills** the mutant; a mutant every test passes with **survived** (a weak test); a mutant no test runs has **no
coverage** (a missing test). A timeout counts as killed. No score threshold: the control blocks on the mutants
themselves.

### Clean layers

`checks/mutation-clean.txt`: one repo-relative glob per line. A surviving or uncovered mutant in a source of a clean
layer **blocks**; elsewhere it is a warning. A layer enters once its sources are clean; only the developer drops one.

Scope of the control (what may enter the list): `shared/src`, `server/src` as mutated (not `initdb/`, `testing/`,
`main.ts`), and the pure modules of the frontend: `src/form-engine`, `src/errors`, `src/types`, `src/api/*-transform.ts`,
`http.ts`, `session.ts`, `dto.ts`, `download-blob.ts`, the `*-schema.ts`, `*-paths.ts` and the other non-hook modules of
`src/containers` and `src/components`. Out of it, mutated but warnings only: React and TanStack hooks (`*-hooks.ts`,
`use*.ts`, `src/api/*-api.ts`, `src/hooks`, `src/contexts`, `src/providers`), covered by the E2E tests.

### Control

```
node checks/mutation.ts [--dry]
```

Mutates every source whose **seal** is missing or stale, one Stryker run per package (reports in
`<package>/reports/mutation/control/`). Every source that does not block is sealed in `reports/mutation/seal.json`
(git-ignored): the hash of its content, of the test files that killed its mutants (those covering a timeout), of the
package's test support (`server/src/testing/`, `src/api/fixtures/`, the vitest config), of its Stryker config and
ignorers, Stryker's version, and the number of mutants left. A change to any of them makes the seal stale; so does a
mutant left once its layer is clean. A test added or edited elsewhere leaves it current: it can only kill more.

- `--dry` lists the sources to mutate and why, and stops.
- `--inventory [--package web|shared|server]`: every source of the package, reports in `<package>/reports/mutation/`,
  sealed the same way. The server takes about 40 minutes, the frontend 2, `shared` 15 seconds.
- `--mutate "server/src/app.ts,server/src/errors.ts:40-60"` reruns files or a line range while fixing. A whole file is
  sealed like the control (the way to re-measure it after adding tests: a new test does not make a seal stale); a line
  range never is.
- One Stryker at a time on the machine: a run waits for the other (`keeptrack-stryker.lock` in the temp folder).
  Concurrent runs starve each other's tests into false timeouts, and a timeout counts as killed.
- Tests failing before any mutation: exit 2, nothing sealed for the package.

### Pre-commit hook

Installed by `pnpm install` (`checks/install-hooks.ts`). For a commit made by Claude Code (`CLAUDECODE=1`), it refuses:

- a staged source Stryker mutates without a current seal of its staged content;
- an added `Stryker disable`;
- a change of a Stryker config's `mutate`, `ignorers`, `ignorePatterns`, `ignoreStatic`, `mutator` or `plugins`, or of
  `stryker-ignorers.ts`;
- a layer dropped from `checks/mutation-clean.txt`.

A merge is not checked; an error in the check lets the commit through with a message. A commit made outside Claude
Code is not checked.

### Triage of a mutant

In this order:

1. **Does the behaviour the mutant changes matter?** No (a guard that changes nothing, a value always overwritten):
   simplify the code; the mutant goes with it.
2. **Write the test of the expected behaviour** (wire contract, stored data, user-visible result), not of what the code
   does today, and never a mirror of a literal of the implementation. It passes and kills the mutant: done.
3. **It fails: the code is wrong.** Fix it test first, in its own commit, and say so.
4. **No test can tell the mutant apart (equivalent):** a second opinion of another model. Both agree: a refactor that
   removes the mutant, added to the catalogue below. They disagree: write the test, or the developer decides.

No exception for one mutant: no `// Stryker disable`, no list of accepted mutants. A filter is the developer's call.

### Filters

`server`: the `log` ignorer (`server/stryker-ignorers.ts`): no mutant inside a `<x>.log.<level>(…)` call.

### Catalogue of equivalent mutants

| Symptom | Why no test sees it | Answer |
| ------- | ------------------- | ------ |

### Tests

`checks/test/`, run by the root vitest (`pnpm test`); `checks/tsconfig.json` (`pnpm check`).
