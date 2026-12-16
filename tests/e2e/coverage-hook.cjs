// Preloaded into `next start` only for `E2E_COVERAGE=1 npm run test:e2e`.
// NODE_V8_COVERAGE is written when a process exits normally, but on Windows
// child.kill() is a hard kill — so the test runner asks the server over IPC to
// flush its coverage and exit cleanly.
process.on('message', (msg) => {
  if (msg === 'flush-coverage-and-exit') {
    require('node:v8').takeCoverage()
    process.exit(0)
  }
})
