// Installs the git pre-commit hook (checks/pre-commit.ts). Run by `pnpm install` (prepare).
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const { status, stdout } = spawnSync('git', ['rev-parse', '--git-path', 'hooks'], { encoding: 'utf8' })
if (status === 0) {
  writeFileSync(join(stdout.trim(), 'pre-commit'), '#!/bin/sh\nexec node checks/pre-commit.ts\n', { mode: 0o755 })
}
