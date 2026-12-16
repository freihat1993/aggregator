import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { createServer as createHttpServer, type Server } from 'node:http'
import { createServer } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { TestProject } from 'vitest/node'

// Boots everything the e2e suite needs, with no Docker or local Postgres:
//   1. PGlite (Postgres compiled to WASM) behind a Postgres wire-protocol socket
//   2. prisma migrate deploy + the real seed, with a random ADMIN_PASSWORD
//   3. next build (unless E2E_SKIP_BUILD=1) and next start
//   4. a fake Perfex CRM on this computer that records the leads the app sends it
// RESEND_API_KEY is deliberately unset, so every notification email fails —
// which is exactly the B-04 path the quote tests rely on.

declare module 'vitest' {
  export interface ProvidedContext {
    baseUrl: string
    /** The fake CRM: GET {crmUrl}/__requests lists every lead the app has sent it */
    crmUrl: string
    adminPassword: string
    /** For tests that must plant rows the API would never accept (legacy data) */
    databaseUrl: string
  }
}

const root = fileURLToPath(new URL('../..', import.meta.url))
const bin = (p: string) => path.join(root, 'node_modules', p)
const children: ChildProcess[] = []

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number }
      srv.close(() => resolve(port))
    })
  })
}

// tests/e2e/crm.test.ts checks that this exact token reaches the fake CRM
const FAKE_CRM_TOKEN = 'e2e-crm-token'

/**
 * Stands in for the Perfex CRM's POST /api/leads. A lead whose name starts with
 * "FAIL" is refused the way the real CRM refuses one (404, "Lead add fail.").
 */
function startFakeCrm(): Promise<{ server: Server; url: string }> {
  const requests: Array<{ authtoken: string; fields: Record<string, string> }> = []
  const server = createHttpServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (req.method === 'GET' && req.url === '/__requests') return send(200, requests)
    if (req.method === 'OPTIONS' && req.url === '/api/leads') {
      return req.headers.authtoken === FAKE_CRM_TOKEN
        ? send(200, { status: true })
        : send(404, { status: false, message: 'Token is not found' })
    }
    if (req.method === 'POST' && req.url === '/api/leads') {
      const form = await new Response(Buffer.concat(chunks), {
        headers: { 'content-type': String(req.headers['content-type']) },
      }).formData()
      const fields = Object.fromEntries([...form].map(([key, value]) => [key, String(value)]))
      requests.push({ authtoken: String(req.headers.authtoken ?? ''), fields })
      if (fields.name?.startsWith('FAIL')) return send(404, { status: false, message: 'Lead add fail.' })
      return send(200, { status: true, message: 'Lead add successful.', record_id: requests.length })
    }
    send(404, { status: false, message: 'Not found' })
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      resolve({ server, url: `http://127.0.0.1:${port}` })
    })
  })
}

function runSync(label: string, args: string[], env: NodeJS.ProcessEnv) {
  const res = spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8' })
  if (res.status !== 0) {
    throw new Error(`[e2e] ${label} failed (exit ${res.status}):\n${res.stdout}\n${res.stderr}`)
  }
}

function start(label: string, args: string[], env: NodeJS.ProcessEnv, readyText: string, ipc = false) {
  return new Promise<ChildProcess>((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe', ...(ipc ? ['ipc' as const] : [])] })
    children.push(child)
    let output = ''
    const timer = setTimeout(() => reject(new Error(`[e2e] ${label} did not start:\n${output}`)), 60_000)
    const onData = (chunk: Buffer) => {
      output += chunk.toString()
      if (output.includes(readyText)) {
        clearTimeout(timer)
        resolve(child)
      }
    }
    child.stdout?.on('data', onData)
    child.stderr?.on('data', onData)
    child.once('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`[e2e] ${label} exited early (code ${code}):\n${output}`))
    })
  })
}

// `E2E_COVERAGE=1 npm run test:e2e` also records which server-side code the
// suite executed (V8 coverage of `next start`, mapped back to the TypeScript
// sources) and writes a report to coverage/e2e.
const coverage = process.env.E2E_COVERAGE === '1'
const rawCoverageDir = path.join(root, 'coverage', 'e2e-raw')

// Source-map paths look like "webpack://aggregator-app/./lib/x.ts" or, for the
// middleware (edge) bundle, "_N_E/middleware.ts" — reduce them to "lib/x.ts".
const projectPath = (p: string) =>
  p.replace(/^webpack:\/\//, '').replace(/^aggregator-app\//, '').replace(/^_N_E\//, '').replace(/^(\.\/)+/, '')

// Server scope only: API routes, server pages/layouts, lib/ and the middleware.
// 'use client' components run their logic in the browser (covered by the
// browser walkthrough), so their one-off server render would skew the numbers.
function isServerSource(sourcePath: string) {
  const rel = projectPath(sourcePath)
  if (rel !== 'middleware.ts' && !/^(app|lib|components)\/.+\.tsx?$/.test(rel)) return false
  try {
    return !/^\s*['"]use client['"]/.test(readFileSync(path.join(root, rel), 'utf8'))
  } catch {
    return false
  }
}

async function writeServerCoverageReport() {
  const { CoverageReport } = await import('monocart-coverage-reports')
  const report = new CoverageReport({
    name: 'E2E server-side coverage',
    outputDir: path.join(root, 'coverage', 'e2e'),
    reports: ['console-summary', 'v8', 'json-summary'],
    entryFilter: (entry) => entry.url.includes('/.next/server/'),
    sourceFilter: isServerSource,
    sourcePath: projectPath,
  })
  await report.addFromDir(rawCoverageDir)
  await report.generate()
}

export default async function setup(project: TestProject) {
  if (coverage) rmSync(rawCoverageDir, { recursive: true, force: true })
  let server: ChildProcess | undefined
  const fakeCrm = await startFakeCrm()
  const dbPort = await freePort()
  const appPort = await freePort()
  const adminPassword = `e2e-${randomBytes(12).toString('hex')}`
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable&connection_limit=1&pgbouncer=true`,
    NEXTAUTH_SECRET: randomBytes(32).toString('base64'),
    NEXTAUTH_URL: `http://localhost:${appPort}`,
    ADMIN_PASSWORD: adminPassword,
    RESEND_API_KEY: '',
    // The real adapter, pointed at the fake CRM. No default source: a quote with
    // no website source must be skipped, not sent somewhere by guesswork.
    CRM_PROVIDER: 'perfex',
    CRM_API_URL: `${fakeCrm.url}/api`,
    CRM_API_TOKEN: FAKE_CRM_TOKEN,
    CRM_LEAD_STATUS_ID: '2',
    CRM_LEAD_ASSIGNED_ID: '1',
    CRM_DEFAULT_SOURCE_ID: '',
    NODE_ENV: 'production',
  }

  try {
    await start(
      'PGlite',
      [bin('@electric-sql/pglite-socket/dist/scripts/server.js'), `--port=${dbPort}`, '--max-connections=10'],
      env,
      'listening'
    )
    runSync('prisma migrate deploy', [bin('prisma/build/index.js'), 'migrate', 'deploy'], env)
    runSync(
      'seed',
      [bin('ts-node/dist/bin.js'), '--project', 'prisma/tsconfig.json', 'prisma/seed.ts'],
      env
    )
    // A coverage run always rebuilds: it needs the source-mapped, unminified server build
    if (coverage || !process.env.E2E_SKIP_BUILD) {
      runSync('next build', [bin('next/dist/bin/next'), 'build'], env)
    }
    const nextArgs = [bin('next/dist/bin/next'), 'start', '-p', String(appPort)]
    server = coverage
      ? await start(
          'next start',
          ['--require', path.join(root, 'tests', 'e2e', 'coverage-hook.cjs'), ...nextArgs],
          { ...env, NODE_V8_COVERAGE: rawCoverageDir },
          'Ready',
          true
        )
      : await start('next start', nextArgs, env, 'Ready')
  } catch (err) {
    children.forEach((c) => c.kill())
    fakeCrm.server.close()
    throw err
  }

  project.provide('baseUrl', `http://localhost:${appPort}`)
  project.provide('crmUrl', fakeCrm.url)
  project.provide('adminPassword', adminPassword)
  project.provide('databaseUrl', env.DATABASE_URL!)

  return async () => {
    if (coverage && server?.connected) {
      const exited = new Promise((resolve) => server!.once('exit', resolve))
      server.send('flush-coverage-and-exit')
      await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 15_000))])
    }
    children.forEach((c) => c.kill())
    fakeCrm.server.close()
    if (coverage) await writeServerCoverageReport()
  }
}
