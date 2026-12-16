import { describe, expect, it } from 'vitest'
import { bundlePatchSchema, bundleSchema } from '@/lib/validation/bundle'
import { parseJson } from '@/lib/validation/parse'
import { quoteListQuerySchema, quoteRequestSchema, quoteStatusSchema } from '@/lib/validation/quote'
import { newServiceSchema, serviceSchema } from '@/lib/validation/service'
import { tierData, tierSchema } from '@/lib/validation/tier'
import { websiteSchema } from '@/lib/validation/website'
import { siteHref } from '@/lib/utils'

const contact = { clientName: 'Client', clientEmail: 'client@example.com' }

describe('quoteRequestSchema', () => {
  it('trims text and turns empty optional fields into undefined', () => {
    const q = quoteRequestSchema.parse({ ...contact, clientName: '  Jane  ', clientCompany: '   ', phone: '', notes: null })
    expect(q.clientName).toBe('Jane')
    expect(q.clientCompany).toBeUndefined()
    expect(q.phone).toBeUndefined()
    expect(q.notes).toBeUndefined()
  })

  it('accepts tier selections and a known cycle; drops client price fields', () => {
    const q = quoteRequestSchema.parse({
      ...contact,
      customItems: [{ tierId: 't1', model: 'managed-annual', price: 1 }],
      totalMonthly: 1,
    } as Record<string, unknown>)
    expect(q.customItems).toEqual([{ tierId: 't1', model: 'managed-annual' }])
    expect('totalMonthly' in q).toBe(false)
  })

  it.each([
    ['empty name', { clientName: '   ' }],
    ['bad email', { clientEmail: 'nope' }],
    ['email over 254 chars', { clientEmail: `${'a'.repeat(250)}@example.com` }],
    ['unknown pricing model', { customItems: [{ tierId: 't', model: 'weekly' }] }],
    ['display label as cycle', { billingCycle: 'Monthly' }],
    ['bundle and custom items together', { bundleId: 'b1', customItems: [{ tierId: 't', model: 'monthly' }] }],
    ['51 items', { customItems: Array(51).fill({ tierId: 't', model: 'monthly' }) }],
  ])('rejects %s', (_name, patch) => {
    expect(quoteRequestSchema.safeParse({ ...contact, ...patch }).success).toBe(false)
  })

  it('passes the honeypot through so the route can drop the request', () => {
    expect(quoteRequestSchema.parse({ ...contact, website: 'http://spam' }).website).toBe('http://spam')
  })
})

describe('quote list + status schemas', () => {
  it.each([
    [{}, { page: 1, limit: 20, status: undefined }],
    [{ page: 'abc', limit: '-5' }, { page: 1, limit: 1 }],
    [{ page: '3', limit: '1000000' }, { page: 3, limit: 100 }],
    [{ page: '2.9', limit: '10.7' }, { page: 2, limit: 10 }],
    [{ status: 'bogus' }, { status: undefined }],
    [{ status: 'closed' }, { status: 'closed' }],
  ])('%j -> %j', (input, expected) => {
    const parsed = quoteListQuerySchema.parse(input) as Record<string, unknown>
    for (const [k, v] of Object.entries(expected)) expect(parsed[k]).toBe(v)
  })

  it('status updates accept only the four known statuses', () => {
    expect(quoteStatusSchema.safeParse({ status: 'proposal_sent' }).success).toBe(true)
    expect(quoteStatusSchema.safeParse({ status: 'archived' }).success).toBe(false)
    expect(quoteStatusSchema.safeParse({}).success).toBe(false)
  })
})

describe('bundle schemas', () => {
  const base = { name: 'B', tagline: 'T', icon: 'x', tag: 'Monthly', tagColor: '#000' }

  it('fills defaults and normalises pricing', () => {
    const b = bundleSchema.parse({ ...base, pricing: { bundlePrice: 90, originalPrice: undefined, commitment: '' } })
    expect(b).toMatchObject({ featured: false, active: true, cycles: [], items: [] })
    expect(b.pricing).toMatchObject({ bundlePrice: 90, originalPrice: null, commitment: null })
  })

  it('rejects a string price and a missing tagline', () => {
    expect(bundleSchema.safeParse({ ...base, items: [{ label: 'x', price: 'oops', type: 'monthly' }] }).success).toBe(false)
    expect(bundleSchema.safeParse({ ...base, tagline: '' }).success).toBe(false)
  })

  it('PATCH accepts a partial update but not empty or unknown fields', () => {
    expect(bundlePatchSchema.parse({ featured: true })).toEqual({ featured: true })
    expect(bundlePatchSchema.safeParse({}).success).toBe(false)
    expect(bundlePatchSchema.safeParse({ price: 1 }).success).toBe(false)
    expect(bundlePatchSchema.safeParse({ active: 'yes' }).success).toBe(false)
  })
})

describe('tier and service schemas', () => {
  it('drops blank feature rows and rejects duplicate pricing models', () => {
    const t = tierSchema.parse({ label: 'Basic', features: [{ text: 'A' }, { text: '  ' }] })
    expect(t.features).toEqual([{ text: 'A' }])
    expect(
      tierSchema.safeParse({ label: 'B', pricing: [{ model: 'monthly', price: 1 }, { model: 'monthly', price: 2 }] }).success
    ).toBe(false)
  })

  it('tierData numbers features and maps pricing rows for Prisma', () => {
    const data = tierData(tierSchema.parse({ label: 'Pro', order: 2, pricing: [{ model: 'one-off', price: 5 }], features: [{ text: 'X' }, { text: 'Y' }] }))
    expect(data.pricing.create).toEqual([{ model: 'one-off', price: 5 }])
    expect(data.features.create).toEqual([{ text: 'X', order: 0 }, { text: 'Y', order: 1 }])
  })

  it('services need a known pricing type; new services may include tiers', () => {
    const s = { categoryId: 'c1', name: 'SEO', pricingType: 'monthly' }
    expect(serviceSchema.parse(s)).toMatchObject({ serviceType: 'individual', active: true, order: 0, description: '' })
    expect(serviceSchema.safeParse({ ...s, pricingType: 'weekly' }).success).toBe(false)
    expect(newServiceSchema.parse({ ...s, tiers: [{ label: 'Basic' }] }).tiers).toHaveLength(1)
  })
})

describe('parseJson', () => {
  const req = (body: string) => new Request('http://x', { method: 'POST', body })

  it('reports malformed JSON', async () => {
    expect(await parseJson(req('{"a":'), quoteStatusSchema)).toEqual({ ok: false, error: 'Invalid JSON body' })
  })

  it('names the failing field in the error', async () => {
    const r = await parseJson(req(JSON.stringify({ name: 'x', items: [{ label: '', price: 1, type: 'monthly' }] })), bundleSchema)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toMatch(/\(/)
  })

  it('returns parsed data on success', async () => {
    expect(await parseJson(req('{"status":"closed"}'), quoteStatusSchema)).toEqual({ ok: true, data: { status: 'closed' } })
  })
})

describe('website schema', () => {
  const valid = { name: 'Website B', slug: 'website-b' }

  it('applies defaults and drops duplicate ids', () => {
    const v = websiteSchema.parse({ ...valid, serviceIds: ['a', 'a', 'b'], url: '' })
    expect(v).toMatchObject({ showAll: false, active: true, url: null, serviceIds: ['a', 'b'], bundleIds: [] })
  })

  it.each(['-a', 'a-', 'a--b', 'A', 'a b', 'a/b', 'a_b', '', 'x'.repeat(61)])('rejects the link name %j', (slug) => {
    expect(websiteSchema.safeParse({ ...valid, slug }).success).toBe(false)
  })

  it('only allows web addresses', () => {
    expect(websiteSchema.safeParse({ ...valid, url: 'https://example.com' }).success).toBe(true)
    expect(websiteSchema.safeParse({ ...valid, url: 'javascript:alert(1)' }).success).toBe(false)
  })

  it('the CRM source ID is optional and becomes null when empty', () => {
    expect(websiteSchema.parse(valid).crmSourceId).toBeNull()
    expect(websiteSchema.parse({ ...valid, crmSourceId: null }).crmSourceId).toBeNull()
    expect(websiteSchema.parse({ ...valid, crmSourceId: 4 }).crmSourceId).toBe(4)
  })

  it.each([0, -1, 1.5, '4', NaN, 2_000_000_001])('rejects the CRM source ID %j', (crmSourceId) => {
    expect(websiteSchema.safeParse({ ...valid, crmSourceId }).success).toBe(false)
  })

  it('the quote form keeps the website link apart from the honeypot', () => {
    const q = quoteRequestSchema.parse({ clientName: 'A', clientEmail: 'a@example.com', site: 'website-b', website: '' })
    expect(q.site).toBe('website-b')
  })
})

describe('siteHref', () => {
  it('adds the website link only when there is one', () => {
    expect(siteHref('/build', 'website-b')).toBe('/build?site=website-b')
    expect(siteHref('/build')).toBe('/build')
  })
})
