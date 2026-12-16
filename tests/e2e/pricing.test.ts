import { randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, baseUrl, loggedInAdmin, postQuote } from './helpers'

type Pricing = { model: string; price: number }
type Tier = { id: string; label: string; pricing: Pricing[] }
type Service = { id: string; name: string; pricingType: string; tiers: Tier[] }
type Bundle = { id: string; name: string; cycles: string[]; pricing: Record<string, number | null> }

let admin: AdminClient
let services: Service[]
let bundles: Bundle[]

const contact = () => ({ clientName: 'Pricing Test', clientEmail: `pricing-${randomBytes(4).toString('hex')}@example.com` })
const priceOf = (tier: Tier, model: string) => tier.pricing.find((p) => p.model === model)?.price ?? 0
const serviceOfType = (type: string) => {
  // Other suites add temporary tiers, including free ones, to the same database.
  // Pick a paid first tier with a price distinct from the submitted test price of 1.
  const model = type === 'both' ? 'managed-annual' : type
  const svc = services.find((s) => {
    const tier = s.tiers[0]
    if (s.pricingType !== type || !tier) return false
    return priceOf(tier, model) > 1
  })
  if (!svc) throw new Error(`no seeded ${type} service`)
  return svc
}
const bundleNamed = (name: string) => bundles.find((b) => b.name.startsWith(name))!

async function storedQuote(quoteId: string) {
  return (await admin.api('GET', `/api/quotes/${quoteId}`)).body
}

beforeAll(async () => {
  admin = await loggedInAdmin()
  const categories = await (await fetch(`${baseUrl()}/api/services`)).json()
  services = categories.flatMap((c: { services: Service[] }) => c.services)
  bundles = await (await fetch(`${baseUrl()}/api/bundles`)).json()
})

describe('custom builder quotes are priced on the server (S-04)', () => {
  it('T04: forged prices and totals are ignored; DB prices are stored', async () => {
    const monthly = serviceOfType('monthly')
    const oneOff = serviceOfType('one-off')
    const [mTier, oTier] = [monthly.tiers[0], oneOff.tiers[0]]

    const r = await postQuote({
      ...contact(),
      customItems: [
        { tierId: mTier.id, model: 'monthly', price: 1, label: 'forged' },
        { tierId: oTier.id, model: 'one-off', price: 1 },
      ],
      totalOneOff: 1,
      totalMonthly: 1,
      billingCycle: 'annual',
    })
    expect(r.status).toBe(200)

    const q = await storedQuote(r.body.quoteId)
    expect(q.totalMonthly).toBe(priceOf(mTier, 'monthly'))
    expect(q.totalOneOff).toBe(priceOf(oTier, 'one-off'))
    // custom quotes derive their own cycle — the client's 'annual' is not trusted
    expect(q.billingCycle).toBe('monthly')
    expect(q.customItems).toEqual([
      expect.objectContaining({ tierId: mTier.id, model: 'monthly', label: `${monthly.name} — ${mTier.label}`, tierLabel: mTier.label, price: priceOf(mTier, 'monthly') }),
      expect.objectContaining({ tierId: oTier.id, model: 'one-off', price: priceOf(oTier, 'one-off') }),
    ])
  })

  it('website (both) tiers are priced per chosen model; consulting is never summed', async () => {
    const web = serviceOfType('both')
    const consulting = serviceOfType('hourly')
    const tier = web.tiers[0]
    const r = await postQuote({
      ...contact(),
      customItems: [
        { tierId: tier.id, model: 'managed-annual' },
        { tierId: consulting.tiers[0].id, model: 'hourly' },
      ],
    })
    expect(r.status).toBe(200)
    const q = await storedQuote(r.body.quoteId)
    expect(q.totalMonthly).toBe(priceOf(tier, 'managed-annual'))
    expect(q.totalOneOff).toBeNull()
    expect(q.customItems[1]).toMatchObject({ type: 'hourly', price: 0, tierLabel: 'Consulting' })
  })

  it('duplicate selections are counted once', async () => {
    const tier = serviceOfType('monthly').tiers[0]
    const r = await postQuote({ ...contact(), customItems: [{ tierId: tier.id, model: 'monthly' }, { tierId: tier.id, model: 'monthly' }] })
    expect(r.status).toBe(200)
    const quote = await storedQuote(r.body.quoteId)
    expect(quote.totalMonthly).toBe(priceOf(tier, 'monthly'))
    expect(quote.customItems).toHaveLength(1)
  })

  it('retains a free tier without adding a monthly charge', async () => {
    const category = (await admin.api('GET', '/api/services')).body[0]
    const svc = await admin.api('POST', '/api/services', {
      categoryId: category.id, name: 'Free monthly test', pricingType: 'monthly', order: 999,
      tiers: [{ label: 'Free', pricing: [{ model: 'monthly', price: 0 }] }],
    })
    expect(svc.status).toBe(201)
    try {
      const tierId = svc.body.tiers[0].id
      const r = await postQuote({ ...contact(), customItems: [{ tierId, model: 'monthly' }] })
      expect(r.status).toBe(200)
      const quote = await storedQuote(r.body.quoteId)
      expect(quote.totalMonthly).toBeNull()
      expect(quote.customItems).toEqual([expect.objectContaining({ tierId, price: 0 })])
    } finally {
      await admin.api('DELETE', '/api/services/' + svc.body.id)
    }
  })

  it('a model the service does not offer -> 400', async () => {
    const tier = serviceOfType('monthly').tiers[0]
    expect((await postQuote({ ...contact(), customItems: [{ tierId: tier.id, model: 'one-off' }] })).status).toBe(400)
  })

  it('tiers of a deactivated service cannot be quoted', async () => {
    const category = (await admin.api('GET', '/api/services')).body[0]
    const svc = await admin.api('POST', '/api/services', {
      categoryId: category.id,
      name: 'Soon Retired',
      pricingType: 'monthly',
      tiers: [{ label: 'Only', pricing: [{ model: 'monthly', price: 100 }] }],
    })
    const tierId = svc.body.tiers[0].id
    expect((await postQuote({ ...contact(), customItems: [{ tierId, model: 'monthly' }] })).status).toBe(200)

    await admin.api('DELETE', `/api/services/${svc.body.id}`)
    expect((await postQuote({ ...contact(), customItems: [{ tierId, model: 'monthly' }] })).status).toBe(400)
  })
})

describe('bundle quotes are priced on the server (S-04, B-05)', () => {
  it('annual cycle stores the annual price and the cycle key', async () => {
    const b = bundleNamed('Digital Starter')
    const r = await postQuote({ ...contact(), bundleId: b.id, billingCycle: 'annual', totalMonthly: 1 })
    expect(r.status).toBe(200)
    const q = await storedQuote(r.body.quoteId)
    expect(q.billingCycle).toBe('annual')
    expect(q.totalMonthly).toBe(b.pricing.annualMonthly)
    expect(q.totalOneOff).toBeNull()
  })

  it('bundles with a set-up fee store both parts', async () => {
    const b = bundleNamed('E-Commerce Launch')
    const q = await storedQuote((await postQuote({ ...contact(), bundleId: b.id, billingCycle: 'monthly' })).body.quoteId)
    expect(q.totalOneOff).toBe(b.pricing.oneOffPrice)
    expect(q.totalMonthly).toBe(b.pricing.monthlyPrice)
  })

  it('no cycle -> the bundle default; one-off bundles have no monthly total', async () => {
    const b = bundleNamed('Brand Launch')
    const q = await storedQuote((await postQuote({ ...contact(), bundleId: b.id })).body.quoteId)
    expect(q.billingCycle).toBe('one-off')
    expect(q.totalOneOff).toBe(b.pricing.oneOffPrice)
    expect(q.totalMonthly).toBeNull()
  })

  it('a cycle the bundle does not offer -> 400', async () => {
    const b = bundleNamed('Brand Launch')
    expect((await postQuote({ ...contact(), bundleId: b.id, billingCycle: 'annual' })).status).toBe(400)
  })

  it('a bundle and custom items together -> 400', async () => {
    const tier = serviceOfType('monthly').tiers[0]
    const r = await postQuote({ ...contact(), bundleId: bundles[0].id, customItems: [{ tierId: tier.id, model: 'monthly' }] })
    expect(r.status).toBe(400)
  })

  it('the admin quote page shows the label, not the key', async () => {
    const b = bundleNamed('Growth')
    const { quoteId } = (await postQuote({ ...contact(), bundleId: b.id, billingCycle: 'annual' })).body
    const html = await (await admin.page(`/admin/quotes/${quoteId}`)).text()
    expect(html).toContain('Annual (billed yearly)')
  })
})
