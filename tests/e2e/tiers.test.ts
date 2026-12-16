import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

type Tier = {
  id: string
  label: string
  featured: boolean
  order: number
  pricing: Array<{ model: string; price: number }>
  features: Array<{ text: string }>
}

let admin: AdminClient
let serviceId: string
let tier: Tier

beforeAll(async () => {
  admin = await loggedInAdmin()
  const categories = await admin.api('GET', '/api/services')
  serviceId = categories.body[0].services[0].id
  tier = (await admin.api('GET', `/api/services/${serviceId}`)).body.tiers[0]
})

const reloadTier = async (id: string) =>
  (await admin.api('GET', `/api/services/${serviceId}`)).body.tiers.find((t: Tier) => t.id === id) as Tier | undefined

describe('tier API (B-01)', () => {
  it('rejects requests without a session', async () => {
    expect((await new AdminClient().api('PUT', `/api/services/tiers/${tier.id}`, {})).status).toBe(401)
  })

  it('PUT saves label, prices and features; blank feature rows are dropped', async () => {
    const newPrice = tier.pricing[0].price + 11
    const res = await admin.api('PUT', `/api/services/tiers/${tier.id}`, {
      ...tier,
      label: `${tier.label} (edited)`,
      pricing: tier.pricing.map((p, i) => ({ ...p, price: i === 0 ? newPrice : p.price })),
      features: [...tier.features, { text: 'New feature' }, { text: '   ' }],
    })
    expect(res.status).toBe(200)

    const after = await reloadTier(tier.id)
    expect(after?.label).toBe(`${tier.label} (edited)`)
    expect(after?.pricing.some((p) => p.price === newPrice)).toBe(true)
    expect(after?.features).toHaveLength(tier.features.length + 1)
    expect(after?.features.at(-1)?.text).toBe('New feature')
  })

  it('PUT rejects unknown or duplicate pricing models', async () => {
    const unknown = await admin.api('PUT', `/api/services/tiers/${tier.id}`, { ...tier, pricing: [{ model: 'weekly', price: 1 }] })
    const duplicate = await admin.api('PUT', `/api/services/tiers/${tier.id}`, {
      ...tier,
      pricing: [{ model: 'monthly', price: 1 }, { model: 'monthly', price: 2 }],
    })
    expect(unknown.status).toBe(400)
    expect(duplicate.status).toBe(400)
  })

  it('PUT on an unknown tier -> 404', async () => {
    expect((await admin.api('PUT', '/api/services/tiers/does-not-exist', { label: 'x' })).status).toBe(404)
  })

  it('POST creates a tier and DELETE removes it for good', async () => {
    const created = await admin.api('POST', `/api/services/${serviceId}/tiers`, {
      label: 'Enterprise',
      order: 9,
      pricing: [{ model: 'monthly', price: 999 }],
      features: [{ text: 'Everything' }],
    })
    expect(created.status).toBe(201)
    expect(created.body.pricing[0].price).toBe(999)

    expect((await admin.api('DELETE', `/api/services/tiers/${created.body.id}`)).status).toBe(200)
    expect(await reloadTier(created.body.id)).toBeUndefined()
  })

  it('POST to an unknown service -> 404', async () => {
    expect((await admin.api('POST', '/api/services/does-not-exist/tiers', { label: 'x' })).status).toBe(404)
  })
})
