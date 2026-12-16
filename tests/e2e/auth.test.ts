import { describe, expect, it } from 'vitest'
import { AdminClient, adminPassword, baseUrl, loggedInAdmin } from './helpers'

describe('admin credentials (S-01)', () => {
  it('rejects a password other than the seeded one', async () => {
    expect(await new AdminClient().login(adminPassword() + '-incorrect')).toBe(false)
  })

  it('the seeded ADMIN_PASSWORD works', async () => {
    expect(await new AdminClient().login()).toBe(true)
  })

  it('the session cookie expires after 8 hours, not 30 days', async () => {
    const csrfRes = await fetch(`${baseUrl()}/api/auth/csrf`)
    const csrfCookie = csrfRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
    const { csrfToken } = await csrfRes.json()
    const res = await fetch(`${baseUrl()}/api/auth/callback/credentials`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', cookie: csrfCookie, 'x-forwarded-for': '10.200.200.200' },
      body: new URLSearchParams({ csrfToken, email: 'admin@holding-company.example', password: adminPassword(), json: 'true' }),
    })
    const session = res.headers.getSetCookie().find((c) => c.includes('session-token'))
    const expires = Date.parse(/Expires=([^;]+)/i.exec(session ?? '')?.[1] ?? '')
    const hours = (expires - Date.now()) / 3_600_000
    expect(hours).toBeGreaterThan(7.9)
    expect(hours).toBeLessThan(8.1)
  })

  it('/admin/account renders the change-password form', async () => {
    const admin = await loggedInAdmin()
    const page = await admin.page('/admin/account')
    expect(page.status).toBe(200)
    expect(await page.text()).toContain('Change Password')
  })
})

describe('login brute-force protection (S-06)', () => {
  it('blocks an IP after 10 failed attempts — even with the right password', async () => {
    const attacker = new AdminClient() // one fixed IP
    for (let i = 0; i < 10; i++) {
      expect(await attacker.login(`wrong-${i}`)).toBe(false)
      expect(attacker.lastLoginError).toBe('CredentialsSignin')
    }
    expect(await attacker.login()).toBe(false)
    expect(attacker.lastLoginError).toBe('TooManyAttempts')

    // other IPs are unaffected
    expect(await new AdminClient().login()).toBe(true)
  })

  it('blocks an email after 30 failures spread across IPs', async () => {
    // Use an address that isn't the real admin so the suite doesn't lock itself out
    const email = 'spray-target@example.com'
    for (let i = 0; i < 30; i++) await new AdminClient().login(`guess-${i}`, email)
    const next = new AdminClient()
    expect(await next.login('another-guess', email)).toBe(false)
    expect(next.lastLoginError).toBe('TooManyAttempts')
  }, 120_000) // 31 bcrypt checks — slower when the server is instrumented for coverage

  it('a successful login clears the failure counters', async () => {
    const admin = new AdminClient()
    for (let i = 0; i < 9; i++) await admin.login(`typo-${i}`)
    expect(await admin.login()).toBe(true)
    for (let i = 0; i < 9; i++) await admin.login(`typo-again-${i}`)
    expect(await admin.login()).toBe(true)
  })
})

describe('POST /api/admin/password (S-01)', () => {
  const current = () => adminPassword()
  const rotated = () => `${adminPassword()}-rotated`

  it('requires a session', async () => {
    const res = await new AdminClient().api('POST', '/api/admin/password', {
      currentPassword: current(),
      newPassword: rotated(),
    })
    expect(res.status).toBe(401)
  })

  it('rejects a wrong current password and a short new one', async () => {
    const admin = await loggedInAdmin()
    const wrong = await admin.api('POST', '/api/admin/password', { currentPassword: 'wrong-password', newPassword: rotated() })
    const short = await admin.api('POST', '/api/admin/password', { currentPassword: current(), newPassword: 'short' })
    expect(wrong.status).toBe(400)
    expect(short.status).toBe(400)
  })

  it('changes the password, then changes it back', async () => {
    const admin = await loggedInAdmin()
    expect((await admin.api('POST', '/api/admin/password', { currentPassword: current(), newPassword: rotated() })).status).toBe(200)
    expect(await new AdminClient().login(current())).toBe(false)

    const again = new AdminClient()
    expect(await again.login(rotated())).toBe(true)
    // restore so the rest of the suite can keep logging in
    expect((await again.api('POST', '/api/admin/password', { currentPassword: rotated(), newPassword: current() })).status).toBe(200)
    expect(await new AdminClient().login(current())).toBe(true)
  })
})
