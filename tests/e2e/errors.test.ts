import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, baseUrl, loggedInAdmin, postQuote } from './helpers'

let admin: AdminClient
let quoteId: string
let bundleId: string

beforeAll(async () => {
  admin = await loggedInAdmin()
  const q = await postQuote({ clientName: 'Errors Test', clientEmail: `errors-${Date.now()}@example.com` })
  quoteId = q.body.quoteId
  bundleId = (await admin.api('GET', '/api/bundles')).body[0].id
})

describe('characters PostgreSQL / Prisma cannot store (found by fuzzing)', () => {
  const health = async () => (await fetch(`${baseUrl()}/api/bundles`)).status

  it.each([
    ['NUL in notes', { notes: 'a\u0000b' }],
    ['NUL in name', { clientName: 'a\u0000b' }],
    ['lone surrogate in notes', { notes: '\ud800' }],
    ['NUL inside a tier id', { customItems: [{ tierId: 'x\u0000', model: 'monthly' }] }],
  ])('quote with %s -> 400, server stays healthy', async (_name, patch) => {
    const r = await postQuote({ clientName: 'Unicode', clientEmail: `uni-${Date.now()}@example.com`, ...patch })
    expect(r.status).toBe(400)
    expect(await health()).toBe(200)
  })

  it('admin bodies with NUL -> 400', async () => {
    expect((await admin.api('PATCH', `/api/bundles/${bundleId}`, { name: 'x\u0000' })).status).toBe(400)
  })

  it.each(['/api/bundles/%00', '/api/services/%00'])('GET %s -> 404', async (path) => {
    expect((await fetch(`${baseUrl()}${path}`)).status).toBe(404)
    expect(await health()).toBe(200)
  })

  it('GET with bytes that are not valid UTF-8 is rejected by Next.js itself (400)', async () => {
    expect((await fetch(`${baseUrl()}/api/bundles/%ED%A0%80`)).status).toBe(400)
    expect(await health()).toBe(200)
  })

  it('admin pages with a NUL id -> 404', async () => {
    expect((await admin.page('/admin/quotes/%00')).status).toBe(404)
  })
})

describe('quote list query params (B-08)', () => {
  it('T11: non-numeric / negative page and limit fall back to sane values', async () => {
    const r = await admin.api('GET', '/api/quotes?page=abc&limit=-5')
    expect(r.status).toBe(200)
    expect(r.body.page).toBe(1)
    expect(r.body.limit).toBe(1)
  })

  it('T12: limit is capped at 100', async () => {
    const r = await admin.api('GET', '/api/quotes?limit=1000000')
    expect(r.status).toBe(200)
    expect(r.body.limit).toBe(100)
  })

  it('an unknown status filter is ignored rather than erroring', async () => {
    expect((await admin.api('GET', '/api/quotes?status=bogus')).status).toBe(200)
  })
})

describe('PATCH /api/quotes/:id (B-08)', () => {
  it('T13: invalid or missing status -> 400', async () => {
    expect((await admin.api('PATCH', `/api/quotes/${quoteId}`, { status: 'archived' })).status).toBe(400)
    expect((await admin.api('PATCH', `/api/quotes/${quoteId}`, {})).status).toBe(400)
  })

  it('malformed JSON -> 400', async () => {
    expect((await admin.api('PATCH', `/api/quotes/${quoteId}`, undefined, '{"status":')).status).toBe(400)
  })

  it('T14: unknown quote -> 404', async () => {
    expect((await admin.api('PATCH', '/api/quotes/does-not-exist', { status: 'contacted' })).status).toBe(404)
  })

  it('a valid status change is saved', async () => {
    const r = await admin.api('PATCH', `/api/quotes/${quoteId}`, { status: 'contacted' })
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('contacted')
  })
})

describe('bundle PATCH / DELETE and service DELETE (B-08)', () => {
  it.each([
    ['wrong type', { featured: 'yes' }],
    ['empty body', {}],
    ['unknown field', { price: 1 }],
  ])('PATCH with %s -> 400', async (_name, body) => {
    expect((await admin.api('PATCH', `/api/bundles/${bundleId}`, body)).status).toBe(400)
  })

  it('PATCH / DELETE on unknown ids -> 404', async () => {
    expect((await admin.api('PATCH', '/api/bundles/does-not-exist', { featured: true })).status).toBe(404)
    expect((await admin.api('DELETE', '/api/bundles/does-not-exist')).status).toBe(404)
    expect((await admin.api('DELETE', '/api/services/does-not-exist')).status).toBe(404)
  })

  it('a valid toggle round-trips', async () => {
    const before = (await admin.api('GET', `/api/bundles/${bundleId}`)).body.featured
    expect((await admin.api('PATCH', `/api/bundles/${bundleId}`, { featured: !before })).body.featured).toBe(!before)
    expect((await admin.api('PATCH', `/api/bundles/${bundleId}`, { featured: before })).body.featured).toBe(before)
  })
})
