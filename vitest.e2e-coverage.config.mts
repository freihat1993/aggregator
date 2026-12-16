import base from './vitest.e2e.config.mts'

// `npm run test:e2e:coverage` — the same end-to-end suite, plus V8 coverage of
// the server code it executes (see tests/e2e/global-setup.ts). Setting the flag
// here works on every shell, unlike `E2E_COVERAGE=1 npm run …`.
process.env.E2E_COVERAGE = '1'

export default base
