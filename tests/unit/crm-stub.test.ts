import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubAdapter } from '@/lib/crm/stub'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CRM stub logging', () => {
  it('never writes client personal data to the logs', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const lead = await stubAdapter.createLead({
      name: 'Jane Client',
      email: 'jane@example.com',
      phone: '+962 7 9999 9999',
      company: 'Client Co',
      notes: 'private notes',
      source: 'custom-builder',
    })
    await stubAdapter.createProposal(lead.id, {
      bundleName: 'Custom Bundle',
      billingCycle: 'monthly',
      totalMonthly: 350,
      items: [{ label: 'SEO — Basic', price: 350 }],
    })

    const logged = JSON.stringify(log.mock.calls)
    for (const secret of ['Jane Client', 'jane@example.com', '9999', 'Client Co', 'private notes']) {
      expect(logged).not.toContain(secret)
    }
    expect(logged).toContain(lead.id)
  })
})
