import { defineConfig } from 'tsdown'

// dist/main.js (the server) and dist/initdb.js: the server's code, its dependencies imported from node_modules.
// @keeptrack/shared is TypeScript source, which Node does not run from node_modules: bundled.
export default defineConfig({
  entry: { main: 'src/main.ts', initdb: 'src/initdb/main.ts' },
  format: 'esm',
  platform: 'node',
  target: 'node24',
  outDir: 'dist',
  fixedExtension: false,
  dts: false,
  sourcemap: true,
  deps: { alwaysBundle: [/^@keeptrack\/shared(\/|$)/] },
})
