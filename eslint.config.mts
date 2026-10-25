import eslintReact from '@eslint-react/eslint-plugin'
import eslint from '@eslint/js'
import pluginQuery from '@tanstack/eslint-plugin-query'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import { flatConfigs as importConfigs } from 'eslint-plugin-import-x'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { configs as tsConfigs } from 'typescript-eslint'

// Module boundaries, see doc/conventions/structure.md. A feature's *-paths.ts is the only door into containers/.
const features = readdirSync(join(import.meta.dirname, 'src/containers'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
const pathBuilders = ['**/*-paths.ts']
const domainComponents = 'src/components/!(Form|Dialog|Error|Layout|Auth)/**'
const boundaryZones = [
  ...features.map((feature) => ({
    target: `src/containers/${feature}`,
    from: `src/containers/!(${feature})/**`,
    except: pathBuilders,
    message: 'A container never imports another container: move the shared code to components/<Domain>/.',
  })),
  ...['components', 'hooks', 'providers', 'contexts', 'theme', 'i18n'].map((folder) => ({
    target: `src/${folder}`,
    from: 'src/containers/**',
    except: pathBuilders,
  })),
  {
    // Tests excepted: they run the engine on the seed templates, converted by the API module.
    target: 'src/form-engine/**/!(*.test).{ts,tsx}',
    from: ['src/containers/**', 'src/api/**', 'src/components/!(Form|Dialog|Error)/**'],
    message: 'The form engine receives its template, values and onSubmit through props.',
  },
  ...['Form', 'Dialog', 'Error', 'Layout', 'Auth'].map((folder) => ({
    target: `src/components/${folder}`,
    from: ['src/form-engine/**', domainComponents],
  })),
  { target: 'src/api', from: ['src/containers/**', 'src/components/**', 'src/form-engine/**'] },
  ...['types', 'errors'].map((folder) => ({
    target: `src/${folder}`,
    from: [`src/!(${folder})/**`, 'src/*.*'],
    message: `${folder}/ is a leaf.`,
  })),
]

export default defineConfig(
  // spikes/ holds throwaway prototypes.
  { ignores: ['dist', 'spikes/**'] },
  eslint.configs.recommended,
  tsConfigs.recommendedTypeChecked,
  tsConfigs.stylisticTypeChecked,
  eslintReact.configs['recommended-type-checked'],
  importConfigs.recommended,
  importConfigs.typescript,
  eslintConfigPrettier,
  reactHooks.configs.flat.recommended,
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
      'import-x/resolver-next': [createTypeScriptImportResolver({ alwaysTryTypes: true })],
      // Virtual module of the msw Vite plugin.
      'import-x/core-modules': ['virtual:msw'],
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
      'react-hooks/exhaustive-deps': 'error',
      // eslint-plugin-react-hooks owns the hook rules; turn off @eslint-react's duplicates.
      '@eslint-react/error-boundaries': 'off',
      '@eslint-react/exhaustive-deps': 'off',
      '@eslint-react/globals': 'off',
      '@eslint-react/immutability': 'off',
      '@eslint-react/purity': 'off',
      '@eslint-react/refs': 'off',
      '@eslint-react/rules-of-hooks': 'off',
      '@eslint-react/set-state-in-effect': 'off',
      '@eslint-react/set-state-in-render': 'off',
      '@eslint-react/static-components': 'off',
      '@eslint-react/unsupported-syntax': 'off',
      '@eslint-react/use-memo': 'off',
      'import-x/no-extraneous-dependencies': 'error',
      'import-x/no-restricted-paths': ['error', { basePath: import.meta.dirname, zones: boundaryZones }],
      'import-x/no-cycle': 'error',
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
