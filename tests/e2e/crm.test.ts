import { randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, crmRequests, loggedInAdmin, postQuote } from './helpers'

// The real CRM adapter (CRM_PROVIDER=perfex) talking to a fake CRM that records
// every lead it receives. A lead's source in the CRM is the website it came from.
type Service = { id: string; name: string; tiers: Array<{ id: string; pricing: Array<{ model: string }> }> }
type Bundle = { id: string; name: string; cycles: string[] }

const tag = () => randomBytes(4).toString('hex')
const email = () => `crm-${tag()}@example.com`
const website = (patch: object = {}) => ({ name: `CRM Site ${tag()}`, slug: `crm-${tag()}`, showAll: true, ...patch })
const customItem = (s: Service) => ({ tierId: s.tiers[0].id, model: s.tiers[0].pricing[0].model })

let admin: AdminClient
let service: Service
let bundle: Bundle

beforeAll(async () => {
  admin = await loggedInAdmin()
  const categories = (await admin.api('GET', '/api/services')).body as Array<{ services: Service[] }>
  service = categories.flatMap((c) => c.services).filter((s) => s.tiers[0]?.pricing.length)[0]
  bundle = ((await admin.api('GET', '/api/bundles')).body as Bundle[])[0]
})

/** The lead the fake CRM got for this customer, if any. */
const leadFor = async (customerEmail: string) => (await crmRequests()).find((r) => r.fields.email === customerEmail)
const saved = async (quoteId: string) => (await admin.api('GET', `/api/quotes/${quoteId}`)).body

describe('a quote from a website with a CRM source', () => {
  it('becomes a lead whose source is that website', async () => {
    const site = (await admin.api('POST', '/api/websites', website({ crmSourceId: 4 }))).body
    const customer = email()
    const r = await postQuote({
      clientName: 'Jane Client',
      clientEmail: customer,
      clientCompany: 'Client Co',
      phone: '+962 7 9999 9999',
      notes: 'Call after 5',
      site: site.slug,
      bundleId: bundle.id,
      billingCycle: bundle.cycles[0],
    })
    expect(r.status).toBe(200)

    const lead = await leadFor(customer)
    expect(lead?.authtoken).toBe('e2e-crm-token')
    expect(lead?.fields).toMatchObject({
      name: 'Jane Client',
      company: 'Client Co',
      phonenumber: '+962 7 9999 9999',
      source: '4',
      status: '2',
      assigned: '1',
    })
    expect(lead?.fields.description).toContain('Call after 5')
    expect(lead?.fields.description).toContain(`Website: ${site.name}`)
    expect(lead?.fields.description).toContain(bundle.name)
    expect(lead?.fields.description).toContain(`Quote ID: ${r.body.quoteId}`)
  })

  it("saves the CRM's lead ID on the quote", async () => {
    const site = (await admin.api('POST', '/api/websites', website({ crmSourceId: 4 }))).body
    const r = await postQuote({ clientName: 'Id', clientEmail: email(), site: site.slug, customItems: [customItem(service)] })
    expect((await saved(r.body.quoteId)).crmLeadId).toMatch(/^\d+$/)
  })

  it('a custom quote lists what was picked', async () => {
    const site = (await admin.api('POST', '/api/websites', website({ crmSourceId: 5 }))).body
    const customer = email()
    await postQuote({ clientName: 'Custom', clientEmail: customer, site: site.slug, customItems: [customItem(service)] })
    const lead = await leadFor(customer)
    expect(lead?.fields.source).toBe('5')
    expect(lead?.fields.description).toContain('Request type: Custom bundle')
    expect(lead?.fields.description).toContain('Items:')
  })

  it('each website sends its own source', async () => {
    const [a, b] = await Promise.all([
      admin.api('POST', '/api/websites', website({ crmSourceId: 3 })),
      admin.api('POST', '/api/websites', website({ crmSourceId: 6 })),
    ])
    const [ea, eb] = [email(), email()]
    await postQuote({ clientName: 'A', clientEmail: ea, site: a.body.slug, customItems: [customItem(service)] })
    await postQuote({ clientName: 'B', clientEmail: eb, site: b.body.slug, customItems: [customItem(service)] })
    expect((await leadFor(ea))?.fields.source).toBe('3')
    expect((await leadFor(eb))?.fields.source).toBe('6')
  })

  it('a new source ID applies to the next quote', async () => {
    const data = website({ crmSourceId: 3 })
    const site = (await admin.api('POST', '/api/websites', data)).body
    expect((await admin.api('PUT', `/api/websites/${site.id}`, { ...data, crmSourceId: 7 })).status).toBe(200)
    const customer = email()
    await postQuote({ clientName: 'Moved', clientEmail: customer, site: site.slug, customItems: [customItem(service)] })
    expect((await leadFor(customer))?.fields.source).toBe('7')
  })
})

describe('a quote the CRM cannot take', () => {
  const unsent = async (customer: string) => {
    expect(await leadFor(customer)).toBeUndefined()
  }

  it('from a website with no CRM source is still saved, and sends nothing', async () => {
    const site = (await admin.api('POST', '/api/websites', website())).body
    const customer = email()
    const r = await postQuote({ clientName: 'No Source', clientEmail: customer, site: site.slug, customItems: [customItem(service)] })
    expect(r.status).toBe(200)
    expect(r.body.success).toBe(true)
    await unsent(customer)
    expect((await saved(r.body.quoteId)).crmLeadId).toBeNull()
  })

  it('with no website link is still saved, and sends nothing when there is no default source', async () => {
    const customer = email()
    const r = await postQuote({ clientName: 'Direct', clientEmail: customer, customItems: [customItem(service)] })
    expect(r.status).toBe(200)
    await unsent(customer)
    expect((await saved(r.body.quoteId)).crmLeadId).toBeNull()
  })

  it('refused by the CRM is still saved, with no lead ID', async () => {
    const site = (await admin.api('POST', '/api/websites', website({ crmSourceId: 4 }))).body
    const customer = email()
    const r = await postQuote({ clientName: 'FAIL please', clientEmail: customer, site: site.slug, customItems: [customItem(service)] })
    expect(r.status).toBe(200)
    expect(r.body.success).toBe(true)
    expect(await leadFor(customer)).toBeDefined() // it was sent, and refused
    expect((await saved(r.body.quoteId)).crmLeadId).toBeNull()
    expect((await saved(r.body.quoteId)).clientName).toBe('FAIL please')
  })

  it('caught by the honeypot sends nothing', async () => {
    const site = (await admin.api('POST', '/api/websites', website({ crmSourceId: 4 }))).body
    const customer = email()
    await postQuote({ clientName: 'Bot', clientEmail: customer, site: site.slug, website: 'http://spam.example' })
    await unsent(customer)
  })

  it('rejected for bad input sends nothing', async () => {
    const site = (await admin.api('POST', '/api/websites', website({ crmSourceId: 4 }))).body
    const customer = email()
    expect((await postQuote({ clientName: '', clientEmail: customer, site: site.slug })).status).toBe(400)
    await unsent(customer)
  })
})

describe('the CRM source ID of a website', () => {
  it('is saved, returned and can be cleared', async () => {
    const data = website({ crmSourceId: 4 })
    const created = (await admin.api('POST', '/api/websites', data)).body
    expect(created.crmSourceId).toBe(4)
    expect((await admin.api('GET', `/api/websites/${created.id}`)).body.crmSourceId).toBe(4)

    const cleared = await admin.api('PUT', `/api/websites/${created.id}`, { ...data, crmSourceId: null })
    expect(cleared.status).toBe(200)
    expect(cleared.body.crmSourceId).toBeNull()
  })

  it('is optional', async () => {
    const created = await admin.api('POST', '/api/websites', website())
    expect(created.status).toBe(201)
    expect(created.body.crmSourceId).toBeNull()
  })

  it.each([0, -1, 1.5, '4', 'abc', 2_000_000_001, {}])('refuses %j', async (crmSourceId) => {
    expect((await admin.api('POST', '/api/websites', website({ crmSourceId }))).status).toBe(400)
  })

  it('shows on the admin pages', async () => {
    const withSource = (await admin.api('POST', '/api/websites', website({ crmSourceId: 4 }))).body
    const without = (await admin.api('POST', '/api/websites', website())).body
    const list = await (await admin.page('/admin/websites')).text()
    expect(list).toContain('CRM source 4')
    expect(list).toContain('No CRM source')
    const edit = await (await admin.page(`/admin/websites/${withSource.id}`)).text()
    expect(edit).toContain('CRM Source ID')
    expect(edit).toMatch(/value="4"/)
    expect((await admin.page(`/admin/websites/${without.id}`)).status).toBe(200)
  })
})
