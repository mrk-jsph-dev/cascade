// Same rule set as the web app (@nuxt/eslint flat config with stylistic rules), without Nuxt's
// project-specific globals. Run with `pnpm lint`; CI fails on any warning.
import { createConfigForNuxt } from '@nuxt/eslint-config/flat'

export default createConfigForNuxt({ features: { stylistic: true } }).append(
  { ignores: ['src/generated/**'] },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    rules: { 'no-console': 'off' },
  },
)
