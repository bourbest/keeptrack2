import eslint from '@eslint/js'
import pluginQuery from '@tanstack/eslint-plugin-query'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import { flatConfigs as importConfigs } from 'eslint-plugin-import-x'
import reactPlugin from 'eslint-plugin-react'
import { configs as reactHooksConfigs } from 'eslint-plugin-react-hooks'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import { configs as tsConfigs } from 'typescript-eslint'

export default defineConfig(
  // spikes/ holds throwaway prototypes.
  { ignores: ['dist', 'spikes/**'] },
  eslint.configs.recommended,
  tsConfigs.recommendedTypeChecked,
  tsConfigs.stylisticTypeChecked,
  reactPlugin.configs.flat.recommended,
  reactPlugin.configs.flat['jsx-runtime'],
  importConfigs.recommended,
  importConfigs.typescript,
  eslintConfigPrettier,
  reactHooksConfigs['recommended-latest'],
  pluginQuery.configs['flat/recommended'],
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: { jsx: true },
      },
      globals: { ...globals.node, ...globals.browser },
    },
    settings: {
      react: { version: 'detect' },
      'import-x/resolver-next': [createTypeScriptImportResolver({ alwaysTryTypes: true })],
    },
    rules: {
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
      '@typescript-eslint/prefer-nullish-coalescing': 0,
      '@typescript-eslint/no-empty-function': 0,
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
      '@typescript-eslint/no-deprecated': 'warn',
      'react/prop-types': 0,
      'react/function-component-definition': ['error', { namedComponents: 'arrow-function' }],
      'react-hooks/exhaustive-deps': 'error',
      'import-x/no-extraneous-dependencies': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            ":matches(JSXElement[openingElement.name.name='Button'], JSXElement[openingElement.name.name='IconButton']) JSXElement[openingElement.name.name='CircularProgress']",
          message: 'Use the built-in `loading` prop instead of a CircularProgress inside a Button/IconButton.',
        },
      ],
    },
  },
  {
    files: ['**/*.{js,jsx,cjs}'],
    extends: [tsConfigs.disableTypeChecked],
  },
)
