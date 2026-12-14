import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Unit tests for framework-independent modules (engine protocol, decoders). They run in Node
// without a Nuxt context; anything needing Nuxt auto-imports belongs in Playwright tests.
export default defineConfig({
  resolve: {
    alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})
