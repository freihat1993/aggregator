import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Unit tests: pure functions, no database or server. Run with `npm test`.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    // `npm run test:coverage` — white-box coverage of the logic the unit tests target
    coverage: {
      provider: 'v8',
      include: ['lib/**/*.ts'],
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: 'coverage/unit',
    },
  },
})
