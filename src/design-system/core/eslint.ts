import eslint from '@eslint/js'
import pluginQuery from '@tanstack/eslint-plugin-query'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import { flatConfigs as ImportFlatConfigs } from 'eslint-plugin-import-x'
import reactPlugin from 'eslint-plugin-react'
import { configs as ReactHooksConfigs } from 'eslint-plugin-react-hooks'
import { defineConfig } from 'eslint/config'
import { configs as TSConfigs } from 'typescript-eslint'

/**
 * Add this to the end of your eslint config to enable typescript-eslint
 * @example
 * {
 *  languageOptions: {
 *    parserOptions: {
 *      projectService: true,
 *      tsconfigRootDir: import.meta.dirname,
 *      ecmaFeatures: {
 *        jsx: true,
 *      },
 *    },
 *    globals: {
 *      ...globals.node,
 *      ...globals.browser,
 *    },
 *  },
 * },
 * {
 *  files: ['**\/*.{js,jsx,cjs}'],
 *  extends: [TSConfigs.disableTypeChecked],
 * },
 *
 */
export const reactEslintConfig = defineConfig([
  {
    ignores: ['**/dist/*'],
  },
  eslint.configs.recommended,
  TSConfigs.recommendedTypeChecked,
  TSConfigs.stylisticTypeChecked,
  reactPlugin.configs.flat.recommended,
  reactPlugin.configs.flat['jsx-runtime'],
  ImportFlatConfigs.recommended,
  ImportFlatConfigs.typescript,
  eslintConfigPrettier,
  ReactHooksConfigs['recommended-latest'],
  ...pluginQuery.configs['flat/recommended'],
  {
    rules: {
      'no-unused-vars': 0,
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      '@typescript-eslint/prefer-nullish-coalescing': 0, // TODO: Activer cette règle, voir implications
      'react/react-in-jsx-scope': 0,
      '@typescript-eslint/no-empty-function': 0,
      'react/jsx-uses-react': 'error',
      'react/jsx-uses-vars': 'error',
      'no-param-reassign': ['error', { props: false }],
      'prefer-destructuring': 0,
      'react/jsx-props-no-spreading': 0,
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
      'no-nested-ternary': 0,
      'no-irregular-whitespace': 0,
      'react/function-component-definition': ['error', { namedComponents: 'arrow-function' }],
      'react/button-has-type': 0,
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'import-x/no-extraneous-dependencies': 'error',
      'react/prop-types': 0, // le check de typescript par défaut marche mieux
      'react/require-default-props': 0, // La règle suggère l'ancienne manière (Component.defaultProps) et ne supporte pas la nouvelle manière: https://react.dev/learn/passing-props-to-a-component#specifying-a-default-value-for-a-prop
      '@typescript-eslint/no-deprecated': 'warn',
      // Ban raw non-ASCII characters inside regex literals. esbuild's charset:'ascii'
      // does NOT escape inside regex literals, so multi-byte UTF-8 sequences survive
      // into the bundle and trigger "Invalid regular expression: missing /" in
      // non-spec-compliant environments (e.g. Facebook Android in-app WebView) that
      // decode module scripts as latin-1. Author with \uXXXX escapes instead.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[regex.pattern=/[^\\u0000-\\u007F]/]',
          message:
            'Regex literals must not contain raw non-ASCII characters. Use \\uXXXX escapes instead (breaks Facebook in-app WebView otherwise).',
        },
        {
          // No hand-rolled spinner inside a Button/IconButton — use the `loading`
          // prop. MUI renders the indicator (theme pins loadingPosition: 'start').
          selector:
            ":matches(JSXElement[openingElement.name.name='Button'], JSXElement[openingElement.name.name='IconButton']) JSXElement[openingElement.name.name='CircularProgress']",
          message:
            'Do not place a CircularProgress inside a Button/IconButton. Use the built-in `loading` prop: <Button loading={...}>.',
        },
      ],
    },
  },
  {
    settings: {
      react: {
        version: 'detect',
      },
      'import-x/resolver-next': [
        createTypeScriptImportResolver({
          alwaysTryTypes: true, // always try to resolve types under `<root>@types` directory even it doesn't contain any source code, like `@types/unist`
          bun: true, // resolve Bun modules https://github.com/import-js/eslint-import-resolver-typescript#bun
        }),
      ],
    },
  },
])
