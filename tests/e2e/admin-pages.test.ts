import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

// Server-rendered admin pages: every one must render for a signed-in admin,
// and the edit pages must 404 for ids that don't exist.
let admin: AdminClient
let bundle: { id: string; name: string }
let service: { id: string; name: string }

beforeAll(async () => {
  admin = await loggedInAdmin()
  bundle = (await admin.api('GET', '/api/bundles')).body[0]
  service = (await admin.api('GET', '/api/services')).body[0].services[0]
})

const render = async (path: string) => {
  const res = await admin.page(path)
  return { status: res.status, html: await res.text() }
}

describe('admin pages render (server components)', () => {
  it.each([
    ['/admin', 'Dashboard'],
    ['/admin/quotes', 'Quotes'],
    ['/admin/services', 'New Service'],
    ['/admin/services/new', 'New Service'],
    ['/admin/bundles', 'New Bundle'],
    ['/admin/bundles/new', 'Bundle'],
    ['/admin/account', 'Change Password'],
  ])('%s', async (path, text) => {
    const page = await render(path)
    expect(page.status).toBe(200)
    expect(page.html).toContain(text)
  })

  it('the bundle and service editors load an existing record', async () => {
    const b = await render(`/admin/bundles/${bundle.id}`)
    const s = await render(`/admin/services/${service.id}`)
    expect(b.status).toBe(200)
    expect(b.html).toContain(bundle.name)
    expect(s.status).toBe(200)
    expect(s.html).toContain(service.name)
  })

  it.each(['/admin/bundles/does-not-exist', '/admin/services/does-not-exist', '/admin/quotes/does-not-exist'])(
    '%s -> 404',
    async (path) => {
      expect((await render(path)).status).toBe(404)
    }
  )
})
