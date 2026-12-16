import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, baseUrl, loggedInAdmin, postQuote } from './helpers'

let admin: AdminClient
let bundleId: string

beforeAll(async () => {
  admin = await loggedInAdmin()
  // A throwaway bundle so other test files keep their seeded ones active
  const created = await admin.api('POST', '/api/bundles', {
    name: 'Retired Bundle',
    tagline: 'Switched off by the e2e suite',
    icon: 'x',
    tag: 'Monthly',
    tagColor: 'teal',
    cycles: ['monthly'],
    items: [{ label: 'Thing', price: 100, type: 'monthly' }],
    pricing: { bundlePrice: 90, originalPrice: 100 },
  })
  bundleId = created.body.id
  await admin.api('PATCH', `/api/bundles/${bundleId}`, { active: false })
})

afterAll(async () => {
  await admin.api('DELETE', `/api/bundles/${bundleId}`)
})

describe('deactivated bundles (S-10)', () => {
  it('T18: the public API and page return 404', async () => {
    expect((await fetch(`${baseUrl()}/api/bundles/${bundleId}`)).status).toBe(404)
    expect((await fetch(`${baseUrl()}/bundle/${bundleId}`)).status).toBe(404)
  })

  it('admins can still load it for editing', async () => {
    const r = await admin.api('GET', `/api/bundles/${bundleId}`)
    expect(r.status).toBe(200)
    expect(r.body.active).toBe(false)
  })

  it('T19: quotes for it are rejected', async () => {
    const r = await postQuote({
      clientName: 'Late Client',
      clientEmail: `late-${randomBytes(4).toString('hex')}@example.com`,
      bundleId,
      billingCycle: 'monthly',
    })
    expect(r.status).toBe(400)
  })

  it('it is left out of the public bundle list', async () => {
    const list = await (await fetch(`${baseUrl()}/api/bundles`)).json()
    expect(list.some((b: { id: string }) => b.id === bundleId)).toBe(false)
  })
})

describe('deactivated services', () => {
  it('are hidden from the public service API but visible to admins', async () => {
    const category = (await admin.api('GET', '/api/services')).body[0]
    const svc = await admin.api('POST', '/api/services', { categoryId: category.id, name: 'Hidden', pricingType: 'monthly' })
    await admin.api('DELETE', `/api/services/${svc.body.id}`)
    expect((await fetch(`${baseUrl()}/api/services/${svc.body.id}`)).status).toBe(404)
    expect((await admin.api('GET', `/api/services/${svc.body.id}`)).status).toBe(200)
  })
})
