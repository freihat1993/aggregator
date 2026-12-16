import { expect, it, inject } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { AdminClient, crmRequests, loggedInAdmin, postQuote } from './helpers'
import { randomUUID } from 'node:crypto'

const path = '/api/admin/crm'
const secret = 'new-private-test-token'

it('restricts CRM settings and the connection check to admins', async () => {
  const guest = new AdminClient()
  for (const method of ['GET', 'PUT', 'POST', 'DELETE']) {
    expect((await guest.api(method, path)).status).toBe(401)
  }
  expect((await guest.page('/admin/crm')).status).toBe(307)
})

it('checks, rotates, maps, pauses and resets Perfex without exposing the token', async () => {
  const admin = await loggedInAdmin()
  const prisma = new PrismaClient({ datasourceUrl: inject('databaseUrl') })
  const initial = await admin.api('GET', path)
  expect(initial.status).toBe(200)
  expect(initial.body.tokenSource).toBe('server')
  expect(JSON.stringify(initial.body)).not.toContain('e2e-crm-token')
  const { settings } = initial.body
  const send = (patch = {}, token = '') => ({
    revision: null, token, settings: { ...settings, ...patch },
  })
  const customer = () => 'settings-' + randomUUID() + '@example.com'
  const bundle = (await admin.api('GET', '/api/bundles')).body[0]
  const quote = (clientEmail: string, site?: string) => postQuote({
    clientEmail, clientName: 'Example', bundleId: bundle.id, billingCycle: bundle.cycles[0], site,
  })
  try {
    const count = (await crmRequests()).length
    expect((await admin.api('POST', path, send())).body.result).toBe('reachable')
    expect((await admin.api('POST', path, send({}, 'wrong-token'))).body.result).toBe('rejected')
    expect((await crmRequests()).length).toBe(count)
    for (const patch of [
      { endpoint: 'https://unapproved.example/api/leads' },
      { endpoint: settings.endpoint + '/changed' },
      { endpoint: settings.endpoint + '?token=test' },
      { assignedId: 0 }, { statusId: 2.1 }, { timeoutSeconds: 90 },
      { fields: { ...settings.fields, email: 'name' } },
    ]) expect((await admin.api('PUT', path, send(patch))).status).toBe(400)

    const patch = { statusId: 12, assignedId: 8, defaultSourceId: 34,
      fields: { ...settings.fields, name: 'fullname' } }
    const saved = await admin.api('PUT', path, send(patch, secret))
    expect(saved.status).toBe(200)
    expect(saved.body.tokenSource).toBe('admin')
    expect(JSON.stringify(saved.body)).not.toContain(secret)
    const row = await prisma.crmSettings.findUniqueOrThrow({ where: { id: 1 } })
    expect(row.encryptedToken).toBeTruthy()
    expect(JSON.stringify(row)).not.toContain(secret)
    const page = await admin.page('/admin/crm')
    expect(page.status).toBe(200)
    const html = await page.text()
    expect(html).toContain('Check connection')
    expect(html).not.toContain(secret)
    expect(html).not.toContain(row.encryptedToken)
    expect((await admin.api('PUT', path, send())).status).toBe(409)

    const second = await admin.api('PUT', path, {
      revision: saved.body.revision, settings: { ...saved.body.settings, assignedId: 9 },
    })
    expect(second.status).toBe(200)
    const direct = customer()
    expect((await quote(direct)).status).toBe(200)
    expect((await crmRequests()).find(r => r.fields.email === direct)).toMatchObject({
      authtoken: secret, fields: { status: '12', assigned: '9', source: '34', fullname: 'Example' },
    })
    const slug = 'settings-' + randomUUID()
    const website = await admin.api('POST', '/api/websites', { slug, name: slug, showAll: true, crmSourceId: 5 })
    expect(website.body.slug).toBe(slug)
    const fromSite = customer()
    expect((await quote(fromSite, slug)).status).toBe(200)
    expect((await crmRequests()).find(r => r.fields.email === fromSite)?.fields.source).toBe('5')

    const paused = await admin.api('PUT', path, {
      revision: second.body.revision, settings: { ...second.body.settings, enabled: false },
    })
    expect(paused.status).toBe(200)
    const skipped = customer()
    expect((await quote(skipped)).body.quoteId).toBeTruthy()
    expect((await crmRequests()).some(r => r.fields.email === skipped)).toBe(false)
    const reset = await admin.api('DELETE', path, { revision: paused.body.revision })
    expect(reset.body).toEqual(initial.body)
  } finally {
    await prisma.crmSettings.deleteMany()
    await prisma.$disconnect()
  }
})
