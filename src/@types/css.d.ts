// Allow side-effect CSS imports (e.g. `@fontsource/inter/400.css`) in a
// tsc-only build. The emitted JS keeps the import; consuming apps' bundlers
// resolve and inject the stylesheet.
declare module '*.css'
