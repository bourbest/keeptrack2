module.exports = {
  semi: false,
  trailingComma: 'all',
  singleQuote: true,
  printWidth: 120,
  tabWidth: 2,
  endOfLine: 'auto',
  overrides: [
    {
      // Run by the legacy `mongo` shell (ES5): no trailing comma after the last argument of a call.
      files: 'server/scripts/prod-counts.js',
      options: { trailingComma: 'es5' },
    },
  ],
}
