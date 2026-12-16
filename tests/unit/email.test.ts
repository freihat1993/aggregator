import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendQuoteNotification } from '@/lib/email'

// Resend's SDK sends through fetch — capture the request instead of sending it.
let sent: { subject: string; html: string }

beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 're_test_key')
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body))
    return new Response(JSON.stringify({ id: 'email_1' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const hostile = {
  quoteId: 'q1',
  clientName: 'Eve<img src=x onerror=alert(1)>',
  clientEmail: 'eve@example.com',
  clientCompany: 'ACME\r\nBcc: victim@example.com',
  phone: '<b>555</b>',
  notes: '<a href="https://evil.example">Click to approve quote</a>',
  billingCycle: 'monthly',
  totalMonthly: 100,
  bundleName: 'Custom Bundle',
  items: [{ label: '<script>x</script>', price: 1, type: 'monthly' }],
}

describe('sendQuoteNotification (S-02)', () => {
  it('T05: escapes every client-supplied value in the HTML body', async () => {
    await sendQuoteNotification(hostile)
    expect(sent.html).not.toContain('<img')
    expect(sent.html).not.toContain('<a href="https://evil')
    expect(sent.html).not.toContain('<script>')
    expect(sent.html).not.toContain('<b>555')
    // still readable to the admin, just inert
    expect(sent.html).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('keeps the subject on one line', async () => {
    await sendQuoteNotification(hostile)
    expect(sent.subject).not.toMatch(/[\r\n]/)
  })
})
