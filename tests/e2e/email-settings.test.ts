import { it, expect } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

it('protects email settings, validates them and persists both messages for admins', async () => {
  const path = '/api/admin/email'
  const guest = new AdminClient()
  expect((await guest.api('PUT', path, {})).status).toBe(401)
  expect((await guest.page('/admin/email')).status).toBe(307)
  const admin = await loggedInAdmin()
  const data = {
    adminEmail: 'quotes@example.com', customerEnabled: true, adminEnabled: true,
    adminSubject: 'Aggregator request', customerSubject: 'Thanks for your request',
    customerMessage: 'Your request is with our team.',
  }
  expect((await admin.api('PUT', path, { ...data, adminEmail: 'invalid' })).status).toBe(400)
  expect((await admin.api('PUT', path, data)).body).toEqual(data)
  const page = await admin.page('/admin/email')
  expect(page.status).toBe(200)
  const html = await page.text()
  expect(html).toContain('Customer thank-you')
  expect(html).toContain(data.customerMessage)
  expect(html).toContain(data.adminEmail)
})
