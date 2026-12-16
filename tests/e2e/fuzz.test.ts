import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, baseUrl, freshIp, loggedInAdmin } from './helpers'

// Black-box robustness: hundreds of random and mutated requests. The server may
// accept or reject them, but must never answer 500 and must stay healthy.
// Seeded so a failure can be replayed: FUZZ_SEED=<n> npm run test:e2e
const SEED = Number(process.env.FUZZ_SEED ?? 20261011)

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(SEED)
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]

const NASTY_STRINGS = [
  '', ' ', 'a'.repeat(6000), '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>',
  "' OR '1'='1", '1; DROP TABLE "Quote";--', '{{7*7}}', '${7*7}', '../../etc/passwd', '%00', '\u0000\u0001\u001f',
  'سلام عليكم', '😀'.repeat(50), '\ud800', 'null', 'undefined', 'NaN', '-1', '1e309', '__proto__', 'constructor',
  'monthly', 'annual', 'one-off', 'managed-annual', 'hourly', 'contacted', 'admin@holding-company.example',
]
const NASTY_NUMBERS = [0, -1, 1, 0.1, -0.0001, 2 ** 31, 2 ** 53 + 1, 1e308, -1e308, 10_000_001, 3.14159]

function randomValue(depth = 0): unknown {
  const r = rand()
  if (depth > 2 || r < 0.3) return pick(NASTY_STRINGS)
  if (r < 0.5) return pick(NASTY_NUMBERS)
  if (r < 0.58) return pick([true, false, null])
  if (r < 0.78) return Array.from({ length: Math.floor(rand() * 4) }, () => randomValue(depth + 1))
  const obj: Record<string, unknown> = {}
  for (let i = 0; i < Math.floor(rand() * 4); i++) obj[pick(['label', 'price', 'type', 'tierId', 'model', 'id', '__proto__', 'x'])] = randomValue(depth + 1)
  return obj
}

/** Replace, delete or add one field of a valid body — the most effective fuzzing */
function mutate(valid: Record<string, unknown>): unknown {
  const r = rand()
  if (r < 0.05) return randomValue()
  const body: Record<string, unknown> = structuredClone(valid)
  const keys = Object.keys(body)
  if (r < 0.75) body[pick(keys)] = randomValue()
  else if (r < 0.9) delete body[pick(keys)]
  else body[pick(['extra', 'id', 'createdAt', 'status', 'price', 'totalMonthly', 'isAdmin'])] = randomValue()
  return body
}

const RAW_BODIES = ['', '{', 'null', '[]', '"str"', '{"a":1}{"b":2}', 'not json at all', '\u0000', '{"clientName":'.padEnd(5000, 'x')]

async function send(method: string, path: string, body: unknown, cookie = '', raw?: string) {
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': freshIp(), ...(cookie ? { cookie } : {}) },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  })
  return res.status
}

let admin: AdminClient
let tierId: string
let bundleId: string
let serviceId: string
let quoteId: string
let websiteId: string
let categoryId: string

beforeAll(async () => {
  admin = await loggedInAdmin()
  // Throwaway records so mutations that happen to be valid don't disturb other tests
  categoryId = (await admin.api('GET', '/api/services')).body[0].id
  const svc = await admin.api('POST', '/api/services', {
    categoryId,
    name: 'Fuzz Service',
    pricingType: 'monthly',
    tiers: [{ label: 'Fuzz Tier', pricing: [{ model: 'monthly', price: 10 }] }],
  })
  serviceId = svc.body.id
  tierId = svc.body.tiers[0].id
  const bundle = await admin.api('POST', '/api/bundles', {
    name: 'Fuzz Bundle', tagline: 'fuzz', icon: 'x', tag: 'Monthly', tagColor: '#000', cycles: ['monthly'],
    items: [{ label: 'Thing', price: 10, type: 'monthly' }], pricing: { bundlePrice: 9 },
  })
  bundleId = bundle.body.id
  const q = await send('POST', '/api/quotes', { clientName: 'Fuzz', clientEmail: `fuzz-${SEED}@example.com` })
  expect(q).toBe(200)
  quoteId = (await admin.api('GET', '/api/quotes?limit=1')).body.quotes[0].id
  websiteId = (await admin.api('POST', '/api/websites', { name: 'Fuzz Site', slug: `fuzz-${SEED}`, serviceIds: [serviceId] })).body.id
}, 60_000)

const NEVER_500 = (status: number) => expect(status, `got ${status}`).toBeLessThan(500)

describe(`fuzzing (seed ${SEED})`, () => {
  it('POST /api/quotes — 200 mutated and random bodies', async () => {
    const valid = () => ({
      clientName: 'Fuzzer',
      clientEmail: `fz-${Math.floor(rand() * 1e9)}@example.com`,
      phone: '+962 7 0000 0000',
      notes: 'hello',
      customItems: [{ tierId, model: 'monthly' }],
      site: `fuzz-${SEED}`,
    })
    for (let i = 0; i < 200; i++) NEVER_500(await send('POST', '/api/quotes', mutate(valid())))
  }, 180_000)

  it('POST /api/quotes — malformed raw bodies', async () => {
    for (const raw of RAW_BODIES) NEVER_500(await send('POST', '/api/quotes', undefined, '', raw))
  })

  it('admin write endpoints — 60 mutations each', async () => {
    const targets: Array<[string, string, Record<string, unknown>]> = [
      ['PUT', `/api/bundles/${bundleId}`, { name: 'Fuzz Bundle', tagline: 'fuzz', icon: 'x', tag: 'M', tagColor: '#000', cycles: ['monthly'], items: [{ label: 'T', price: 10, type: 'monthly' }], pricing: { bundlePrice: 9 } }],
      ['PATCH', `/api/bundles/${bundleId}`, { featured: false }],
      ['PUT', `/api/services/${serviceId}`, { categoryId, name: 'Fuzz Service', description: '', pricingType: 'monthly', serviceType: 'individual', active: true, order: 1 }],
      ['PUT', `/api/services/tiers/${tierId}`, { label: 'Fuzz Tier', order: 0, pricing: [{ model: 'monthly', price: 10 }], features: [{ text: 'f' }] }],
      ['POST', `/api/services/${serviceId}/tiers`, { label: 'Extra', pricing: [{ model: 'monthly', price: 1 }] }],
      ['PATCH', `/api/quotes/${quoteId}`, { status: 'contacted' }],
      ['PUT', `/api/websites/${websiteId}`, { name: 'Fuzz Site', slug: `fuzz-${SEED}`, url: 'https://example.com', showAll: false, active: true, serviceIds: [serviceId], bundleIds: [bundleId] }],
      ['PATCH', `/api/websites/${websiteId}`, { active: true }],
      ['POST', '/api/websites', { name: 'Fuzz New', slug: `fuzz-${SEED}` }],
      ['POST', '/api/admin/password', { currentPassword: 'not-the-password', newPassword: 'x'.repeat(12) }],
    ]
    for (const [method, path, valid] of targets) {
      for (let i = 0; i < 60; i++) NEVER_500(await send(method, path, mutate(valid), admin.cookie))
      for (const raw of RAW_BODIES) NEVER_500(await send(method, path, undefined, admin.cookie, raw))
    }
  }, 240_000)

  it('GET endpoints — random ids and query strings', async () => {
    for (let i = 0; i < 40; i++) {
      const id = encodeURIComponent(String(randomValue(2)).toWellFormed())
      const qs = new URLSearchParams({ page: String(randomValue(2)), limit: String(randomValue(2)), status: String(randomValue(2)) })
      NEVER_500(await send('GET', `/api/bundles/${id}`, undefined))
      NEVER_500(await send('GET', `/api/services/${id}`, undefined))
      NEVER_500(await send('GET', `/api/quotes?${qs}`, undefined, admin.cookie))
      NEVER_500(await send('GET', `/api/quotes/${id}`, undefined, admin.cookie))
      NEVER_500(await send('GET', `/api/websites/${id}`, undefined, admin.cookie))
    }
  }, 120_000)

  it('the server is still healthy and the admin password unchanged afterwards', async () => {
    expect(await send('GET', '/api/bundles', undefined)).toBe(200)
    expect(await new AdminClient().login()).toBe(true)
  })
})
