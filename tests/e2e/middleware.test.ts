import { describe, expect, it } from 'vitest'
import { AdminClient, baseUrl, loggedInAdmin } from './helpers'

const ADMIN_PAGES = ['/admin', '/admin/quotes', '/admin/services', '/admin/bundles', '/admin/websites', '/admin/account', '/admin/not-a-page']

describe('admin middleware (S-07)', () => {
  it.each(ADMIN_PAGES)('anonymous %s is redirected to login by the middleware', async (path) => {
    const res = await new AdminClient().page(path)
    expect([302, 307]).toContain(res.status)
    const location = new URL(res.headers.get('location') ?? '', 'http://x')
    expect(location.pathname).toBe('/admin/login')
    // withAuth adds callbackUrl; the per-page redirect() fallbacks don't — so this
    // proves the middleware, not the page, did the redirect
    expect(location.searchParams.get('callbackUrl')).toContain(path)
  })

  it('the login page itself stays public', async () => {
    expect((await new AdminClient().page('/admin/login')).status).toBe(200)
  })

  it('a garbage session cookie is rejected', async () => {
    const res = await fetch(`${baseUrl()}/admin`, {
      redirect: 'manual',
      headers: { cookie: 'next-auth.session-token=forged' },
    })
    expect([302, 307]).toContain(res.status)
  })

  it('a logged-in admin gets through', async () => {
    const admin = await loggedInAdmin()
    expect((await admin.page('/admin')).status).toBe(200)
    expect((await admin.page('/admin/quotes')).status).toBe(200)
  })
})
