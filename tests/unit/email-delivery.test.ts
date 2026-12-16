import { afterEach, describe, expect, it, vi } from 'vitest'
import { deliverQuoteEmails } from '@/lib/email'
import { emailDefaults, emailSchema } from '@/lib/email-settings'

const quote = {
  quoteId: 'Q-42', clientName: 'Sam', clientCompany: 'Example Co.', clientEmail: 'sam@example.com',
  notes: 'Private notes', bundleName: 'Custom', totalMonthly: 350, totalOneOff: 800,
  items: [{ label: 'Social media marketing', type: 'monthly', price: 350 }],
}
const settings = { ...emailDefaults(), adminEmail: 'sales@example.com' }
function capture(failAdmin = false) {
  const messages: { to: string[]; html: string; subject: string; reply_to?: string }[] = []
  vi.stubEnv('RESEND_API_KEY', 're_fake')
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const message = JSON.parse(String(init.body))
    messages.push(message)
    const failure = failAdmin && message.to.includes(settings.adminEmail)
    return Response.json(failure ? { message: 'rejected', name: 'validation_error' } : { id: 'sent' },
      { status: failure ? 422 : 200 })
  })
  return messages
}
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('Aggregator email delivery', () => {
  it('sends separate, audience-specific messages', async () => {
    const messages = capture()
    await deliverQuoteEmails(quote, { ...settings, customerMessage: 'Thanks <Sam>!' })
    expect(messages).toHaveLength(2)
    const admin = messages.find(m => m.to.includes(settings.adminEmail))!
    const customer = messages.find(m => m.to.includes(quote.clientEmail))!
    for (const value of ['Sam', quote.clientEmail, quote.clientCompany, quote.notes, 'Social media marketing', '350 JOD/mo', '800 JOD'])
      expect(admin.html).toContain(value)
    expect(customer.subject).toBe(settings.customerSubject)
    expect(customer.html).toContain('Thanks &lt;Sam&gt;!')
    expect(customer.html).toContain('Q-42')
    expect(customer.html).not.toContain(quote.notes)
    expect(customer.html).not.toContain(settings.adminEmail)
  })
  it('respects both switches', async () => {
    const messages = capture()
    await deliverQuoteEmails(quote, { ...settings, customerEnabled: false, adminEnabled: false })
    expect(messages).toHaveLength(0)
    await deliverQuoteEmails(quote, { ...settings, customerEnabled: false })
    expect(messages[0].to).toContain(settings.adminEmail)
    await deliverQuoteEmails(quote, { ...settings, adminEnabled: false })
    expect(messages[1].to).toContain(quote.clientEmail)
  })
  it('still sends the customer confirmation when Resend rejects the admin email', async () => {
    const messages = capture(true)
    await expect(deliverQuoteEmails(quote, settings)).rejects.toThrow('incomplete')
    expect(messages.some(m => m.to.includes(quote.clientEmail))).toBe(true)
  })
  it('rejects malformed addresses and multiline subjects', () => {
    expect(emailSchema.safeParse({ ...settings, adminEmail: 'invalid' }).success).toBe(false)
    expect(emailSchema.safeParse({ ...settings, customerSubject: 'Hi\nBcc: bad' }).success).toBe(false)
  })
})
