import { randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, baseUrl, loggedInAdmin, postQuote } from './helpers'

// A website link (/?site=<slug>) shows only what was ticked for that website,
// and a quote from it may only contain those things.
type Service = { id: string; name: string; tiers: Array<{ id: string; pricing: Array<{ model: string }> }> }
type Bundle = { id: string; name: string; cycles: string[] }

const tag = () => randomBytes(4).toString('hex')
const email = () => `site-${tag()}@example.com`
const page = async (path: string) => {
  const res = await fetch(`${baseUrl()}${path}`)
  return { status: res.status, html: await res.text() }
}

let admin: AdminClient
let offered: Service
let other: Service
let offeredBundle: Bundle
let otherBundle: Bundle
let slug: string
let websiteId: string

const customItem = (s: Service) => ({ tierId: s.tiers[0].id, model: s.tiers[0].pricing[0].model })
const website = (patch: object = {}) => ({ name: `Site ${tag()}`, slug: `site-${tag()}`, ...patch })

beforeAll(async () => {
  admin = await loggedInAdmin()
  const categories = (await admin.api('GET', '/api/services')).body as Array<{ services: Service[] }>
  const services = categories.flatMap((c) => c.services).filter((s) => s.tiers[0]?.pricing.length)
  offered = services[0]
  other = services[services.length - 1]
  const bundles = (await admin.api('GET', '/api/bundles')).body as Bundle[]
  offeredBundle = bundles[0]
  otherBundle = bundles[1]

  const created = await admin.api('POST', '/api/websites', website({ serviceIds: [offered.id], bundleIds: [offeredBundle.id] }))
  expect(created.status).toBe(201)
  slug = created.body.slug
  websiteId = created.body.id
})

describe('customer pages with a website link', () => {
  it('the home page shows only the ticked bundles and keeps the link', async () => {
    const { html } = await page(`/?site=${slug}`)
    expect(html).toContain(offeredBundle.name)
    expect(html).not.toContain(otherBundle.name)
    expect(html).toContain(`/bundle/${offeredBundle.id}?site=${slug}`)
    expect(html).toContain(`/build?site=${slug}`)
  })

  it('the builder shows only the ticked services', async () => {
    const { html } = await page(`/build?site=${slug}`)
    expect(html).toContain(offered.name)
    expect(html).not.toContain(other.name)
  })

  it('a bundle that is not ticked is not found through that link', async () => {
    expect((await page(`/bundle/${offeredBundle.id}?site=${slug}`)).status).toBe(200)
    expect((await page(`/bundle/${otherBundle.id}?site=${slug}`)).status).toBe(404)
  })

  it('the checkout keeps the link on its back button', async () => {
    expect((await page(`/bundle/${offeredBundle.id}?site=${slug}`)).html).toContain(`href="/?site=${slug}"`)
  })

  it.each(['/', '/?site=does-not-exist', '/?site=BAD%20VALUE', '/?site=a&site=b'])('%s shows the full catalogue', async (path) => {
    const { html } = await page(path)
    expect(html).toContain(offeredBundle.name)
    expect(html).toContain(otherBundle.name)
    expect(html).not.toContain('/build?site=')
  })

  it('a website with nothing ticked hides both sections', async () => {
    const empty = (await admin.api('POST', '/api/websites', website())).body
    const { html } = await page(`/?site=${empty.slug}`)
    expect(html).not.toContain('Ready-Made Bundles')
    expect(html).not.toContain('Build My Bundle')
  })

  it('show-all shows everything and keeps the link', async () => {
    const all = (await admin.api('POST', '/api/websites', website({ showAll: true }))).body
    const { html } = await page(`/?site=${all.slug}`)
    expect(html).toContain(offeredBundle.name)
    expect(html).toContain(otherBundle.name)
    expect(html).toContain(`/build?site=${all.slug}`)
    expect((await page(`/build?site=${all.slug}`)).html).toContain(other.name)
  })

  it('switching a website off falls back to the full catalogue', async () => {
    const off = (await admin.api('POST', '/api/websites', website({ bundleIds: [offeredBundle.id] }))).body
    expect((await admin.api('PATCH', `/api/websites/${off.id}`, { active: false })).status).toBe(200)
    expect((await page(`/?site=${off.slug}`)).html).toContain(otherBundle.name)
  })
})

describe('POST /api/quotes with a website', () => {
  const saved = async (quoteId: string) => (await admin.api('GET', `/api/quotes/${quoteId}`)).body

  it('saves which website a bundle quote came from', async () => {
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), site: slug, bundleId: offeredBundle.id, billingCycle: offeredBundle.cycles[0] })
    expect(r.status).toBe(200)
    expect((await saved(r.body.quoteId)).websiteId).toBe(websiteId)
  })

  it('saves which website a custom quote came from', async () => {
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), site: slug, customItems: [customItem(offered)] })
    expect(r.status).toBe(200)
    expect((await saved(r.body.quoteId)).websiteId).toBe(websiteId)
  })

  it('a quote without a website works as before', async () => {
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), customItems: [customItem(other)] })
    expect(r.status).toBe(200)
    expect((await saved(r.body.quoteId)).websiteId).toBeNull()
  })

  it('refuses a service the website does not offer', async () => {
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), site: slug, customItems: [customItem(offered), customItem(other)] })
    expect(r.status).toBe(400)
    expect(r.body.error).toContain('not available on this website')
  })

  it('refuses a bundle the website does not offer', async () => {
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), site: slug, bundleId: otherBundle.id, billingCycle: otherBundle.cycles[0] })
    expect(r.status).toBe(400)
  })

  it('a show-all website accepts anything', async () => {
    const all = (await admin.api('POST', '/api/websites', website({ showAll: true }))).body
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), site: all.slug, customItems: [customItem(other)] })
    expect(r.status).toBe(200)
  })

  it.each(['does-not-exist', 'BAD VALUE'])('refuses the unknown website %s', async (site) => {
    expect((await postQuote({ clientName: 'Site', clientEmail: email(), site })).status).toBe(400)
  })

  it('refuses a website that was switched off', async () => {
    const off = (await admin.api('POST', '/api/websites', website({ active: false }))).body
    expect((await postQuote({ clientName: 'Site', clientEmail: email(), site: off.slug })).status).toBe(400)
  })

  it('the honeypot still works next to the website field', async () => {
    const r = await postQuote({ clientName: 'Bot', clientEmail: email(), site: slug, website: 'http://spam.example' })
    expect(r.status).toBe(200)
    expect(r.body.quoteId).toBeUndefined()
  })

  it('the admin quote pages show the website name', async () => {
    const name = `Named ${tag()}`
    const site = (await admin.api('POST', '/api/websites', website({ name, showAll: true }))).body
    const r = await postQuote({ clientName: 'Site', clientEmail: email(), site: site.slug })
    expect(await (await admin.page('/admin/quotes')).text()).toContain(name)
    expect(await (await admin.page(`/admin/quotes/${r.body.quoteId}`)).text()).toContain(name)
  })
})

describe('managing websites', () => {
  it('saves and replaces the ticked services and bundles', async () => {
    const data = website({ serviceIds: [offered.id], bundleIds: [offeredBundle.id] })
    const { id } = (await admin.api('POST', '/api/websites', data)).body
    const put = await admin.api('PUT', `/api/websites/${id}`, { ...data, serviceIds: [other.id], bundleIds: [] })
    expect(put.status).toBe(200)
    const read = (await admin.api('GET', `/api/websites/${id}`)).body
    expect(read.services).toEqual([{ id: other.id }])
    expect(read.bundles).toEqual([])
  })

  it('lists websites', async () => {
    const list = await admin.api('GET', '/api/websites')
    expect(list.body.some((w: { id: string }) => w.id === websiteId)).toBe(true)
  })

  it('refuses a link name that is already used, on create and on edit', async () => {
    expect((await admin.api('POST', '/api/websites', website({ slug }))).status).toBe(409)
    const data = website()
    const { id } = (await admin.api('POST', '/api/websites', data)).body
    expect((await admin.api('PUT', `/api/websites/${id}`, { ...data, slug })).status).toBe(409)
  })

  it.each([
    ['no name', { name: '' }],
    ['spaces in the link name', { slug: 'has space' }],
    ['capitals in the link name', { slug: 'HasCaps' }],
    ['a link name with a path', { slug: 'a/b' }],
    ['a script address', { url: 'javascript:alert(1)' }],
    ['an unknown service', { serviceIds: ['does-not-exist'] }],
    ['an unknown bundle', { bundleIds: ['does-not-exist'] }],
  ])('%s -> 400', async (_name, patch) => {
    expect((await admin.api('POST', '/api/websites', website(patch))).status).toBe(400)
  })

  it.each([
    ['GET', undefined],
    ['PUT', website()],
    ['PATCH', { active: true }],
  ])('%s on a website that does not exist -> 404', async (method, body) => {
    expect((await admin.api(method, '/api/websites/does-not-exist', body)).status).toBe(404)
  })

  it('PATCH only accepts the active switch', async () => {
    expect((await admin.api('PATCH', `/api/websites/${websiteId}`, { slug: 'x' })).status).toBe(400)
  })

  it('the admin pages render', async () => {
    expect(await (await admin.page('/admin/websites')).text()).toContain(`/?site=${slug}`)
    expect((await admin.page('/admin/websites/new')).status).toBe(200)
    expect(await (await admin.page(`/admin/websites/${websiteId}`)).text()).toContain(slug)
    expect((await admin.page('/admin/websites/does-not-exist')).status).toBe(404)
  })
})
