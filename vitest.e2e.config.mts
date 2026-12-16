import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// End-to-end API tests against a real production build and an embedded Postgres.
// Run with `npm run test:e2e` (set E2E_SKIP_BUILD=1 to reuse an existing .next build).
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    include: ['tests/e2e/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/e2e/global-setup.ts'],
    // One shared server and database — run files one after another
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
