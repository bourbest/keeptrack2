import { defineConfig } from 'eslint/config'
import globals from 'globals'
import { configs as TSConfigs } from 'typescript-eslint'
import { reactEslintConfig } from './src/design-system/core/eslint'
import { muiEslintConfig } from './src/design-system/ui/eslint'

export default defineConfig(
  // The design system copied from Iceberg.Common keeps its own conventions; app rules don't apply to it.
  // spikes/ holds throwaway prototypes.
  { ignores: ['dist', 'src/design-system/**', 'spikes/**'] },
  reactEslintConfig,
  muiEslintConfig,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
  },
  {
    files: ['**/*.{js,jsx,cjs}'],
    extends: [TSConfigs.disableTypeChecked],
  },
)
