import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { leadDescription, perfexAdapter } from '@/lib/crm/perfex'

const TOKEN = 'unit-test-token-abc123'
const ENV_KEYS = ['CRM_API_URL', 'CRM_API_TOKEN', 'CRM_LEAD_STATUS_ID', 'CRM_LEAD_ASSIGNED_ID', 'CRM_DEFAULT_SOURCE_ID'] as const
const GOOD_ENV: Record<string, string> = {
  CRM_API_URL: 'https://crm.example.test/api/',
  CRM_API_TOKEN: TOKEN,
  CRM_LEAD_STATUS_ID: '2',
  CRM_LEAD_ASSIGNED_ID: '1',
}

const lead = {
  name: 'Jane Client',
  email: 'jane@example.com',
  company: 'Client Co',
  phone: '+962 7 9999 9999',
  source: 'bundle-checkout',
  website: 'Website X',
  crmSourceId: 4,
  notes: 'Please call after 5pm',
  quoteId: 'quote_123',
  quote: {
    bundleName: 'Growth Bundle',
    billingCycle: 'monthly',
    totalOneOff: 500,
    totalMonthly: 350,
    items: [{ label: 'SEO — Basic', price: 350 }],
  },
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const fetchMock = vi.fn()
const saved: Record<string, string | undefined> = {}

function setEnv(env: Record<string, string>) {
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, env)
}

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key]
  setEnv(GOOD_ENV)
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
})

const sentForm = () => Object.fromEntries(fetchMock.mock.calls[0][1].body as FormData) as Record<string, string>

describe('Perfex adapter: the request', () => {
  it('posts one form to {CRM_API_URL}/leads with the token in a header', async () => {
    fetchMock.mockResolvedValue(json({ status: true, message: 'Lead add successful.', record_id: 7 }))
    await perfexAdapter.createLead(lead)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://crm.example.test/api/leads')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ authtoken: TOKEN })
    expect(init.body).toBeInstanceOf(FormData)
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('never follows a redirect, so the token cannot be sent somewhere else', async () => {
    fetchMock.mockResolvedValue(json({ status: true, record_id: 1 }))
    await perfexAdapter.createLead(lead)
    expect(fetchMock.mock.calls[0][1].redirect).toBe('manual')
  })

  it('maps the customer, the source, the status and the staff member', async () => {
    fetchMock.mockResolvedValue(json({ status: true, record_id: 1 }))
    await perfexAdapter.createLead(lead)
    const form = sentForm()
    expect(form).toMatchObject({
      name: 'Jane Client',
      email: 'jane@example.com',
      company: 'Client Co',
      phonenumber: '+962 7 9999 9999',
      source: '4',
      status: '2',
      assigned: '1',
    })
    expect(JSON.stringify(form)).not.toContain(TOKEN)
  })

  it('leaves out the company and the phone number when there are none', async () => {
    fetchMock.mockResolvedValue(json({ status: true, record_id: 1 }))
    await perfexAdapter.createLead({ name: 'A', email: 'a@example.com', source: 'custom-builder', crmSourceId: 4 })
    expect(Object.keys(sentForm()).sort()).toEqual(['assigned', 'description', 'email', 'name', 'source', 'status'])
  })

  it('uses CRM_DEFAULT_SOURCE_ID when the website has no source', async () => {
    process.env.CRM_DEFAULT_SOURCE_ID = '9'
    fetchMock.mockResolvedValue(json({ status: true, record_id: 1 }))
    await perfexAdapter.createLead({ ...lead, crmSourceId: undefined })
    expect(sentForm().source).toBe('9')
  })

  it("the website's own source wins over the default", async () => {
    process.env.CRM_DEFAULT_SOURCE_ID = '9'
    fetchMock.mockResolvedValue(json({ status: true, record_id: 1 }))
    await perfexAdapter.createLead(lead)
    expect(sentForm().source).toBe('4')
  })

  it('has no proposal step: this token cannot create proposals', () => {
    expect(perfexAdapter.createProposal).toBeUndefined()
  })
})

describe('Perfex adapter: the reply', () => {
  it('returns the new lead ID as text', async () => {
    fetchMock.mockResolvedValue(json({ status: true, message: 'Lead add successful.', record_id: 42 }))
    expect(await perfexAdapter.createLead(lead)).toEqual({ id: '42' })
  })

  it('still succeeds when the CRM sends no ID back', async () => {
    fetchMock.mockResolvedValue(json({ status: true, message: 'Lead add successful.' }))
    expect(await perfexAdapter.createLead(lead)).toEqual({ id: 'unknown' })
  })

  it.each([
    ['a refusal', json({ status: false, message: 'Lead add fail.' }, 404)],
    ['a permission error', json({ status: false, message: 'no permission' }, 403)],
    ['a refusal sent with HTTP 200', json({ status: false, message: 'Lead add fail.' }, 200)],
    ['a web page instead of JSON', new Response('<html>Bad gateway</html>', { status: 502 })],
    ['an empty reply', new Response('', { status: 200 })],
  ])('throws on %s', async (_name, response) => {
    fetchMock.mockResolvedValue(response)
    await expect(perfexAdapter.createLead(lead)).rejects.toThrow(/CRM refused the lead/)
  })

  it("passes on the CRM's message and the HTTP status", async () => {
    fetchMock.mockResolvedValue(json({ status: false, message: 'Lead add fail.' }, 404))
    await expect(perfexAdapter.createLead(lead)).rejects.toThrow('HTTP 404): Lead add fail.')
  })

  it('does not let the token or the customer into an error message', async () => {
    fetchMock.mockResolvedValue(json({ status: false, message: `bad token ${TOKEN} for jane@example.com` }, 403))
    const error = await perfexAdapter.createLead(lead).catch((e: Error) => e)
    expect((error as Error).message).not.toContain(TOKEN)
    expect((error as Error).message).toContain('[token]')
  })

  it('keeps a long CRM message short', async () => {
    fetchMock.mockResolvedValue(json({ status: false, message: 'x'.repeat(5000) }, 500))
    const error = (await perfexAdapter.createLead(lead).catch((e: Error) => e)) as Error
    expect(error.message.length).toBeLessThan(300)
  })

  it('lets a network failure through for the caller to log', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))
    await expect(perfexAdapter.createLead(lead)).rejects.toThrow('fetch failed')
  })
})

describe('Perfex adapter: settings', () => {
  it.each(['CRM_API_URL', 'CRM_API_TOKEN', 'CRM_LEAD_STATUS_ID', 'CRM_LEAD_ASSIGNED_ID'])(
    'says which setting is missing: %s',
    async (name) => {
      const env = { ...GOOD_ENV }
      delete env[name]
      setEnv(env)
      await expect(perfexAdapter.createLead(lead)).rejects.toThrow(`${name} is missing`)
      expect(fetchMock).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['CRM_LEAD_STATUS_ID', 'abc'],
    ['CRM_LEAD_STATUS_ID', '0'],
    ['CRM_LEAD_STATUS_ID', '1.5'],
    ['CRM_LEAD_ASSIGNED_ID', '-1'],
    ['CRM_DEFAULT_SOURCE_ID', 'x'],
  ])('refuses %s = %s', async (name, value) => {
    setEnv({ ...GOOD_ENV, [name]: value })
    await expect(perfexAdapter.createLead(lead)).rejects.toThrow(`${name} must be a whole number above 0`)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['plain http to another computer', 'http://crm.example.test/api'],
    ['an ftp address', 'ftp://crm.example.test/api'],
    ['something that is not an address', 'not a url'],
  ])('refuses %s', async (_name, url) => {
    setEnv({ ...GOOD_ENV, CRM_API_URL: url })
    await expect(perfexAdapter.createLead(lead)).rejects.toThrow(/CRM_API_URL/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each(['http://localhost:4000/api', 'http://127.0.0.1:4000/api'])('allows %s for local testing', async (url) => {
    setEnv({ ...GOOD_ENV, CRM_API_URL: url })
    fetchMock.mockResolvedValue(json({ status: true, record_id: 1 }))
    await perfexAdapter.createLead(lead)
    expect(fetchMock.mock.calls[0][0]).toBe(`${url}/leads`)
  })

  it('says what to do when there is no source at all', async () => {
    await expect(perfexAdapter.createLead({ ...lead, crmSourceId: undefined })).rejects.toThrow(
      'set its CRM source ID in Admin → Websites'
    )
    await expect(perfexAdapter.createLead({ ...lead, crmSourceId: undefined, website: undefined })).rejects.toThrow(
      'CRM_DEFAULT_SOURCE_ID'
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('names no customer data in a settings error', async () => {
    setEnv({ ...GOOD_ENV, CRM_API_TOKEN: '' })
    const error = (await perfexAdapter.createLead(lead).catch((e: Error) => e)) as Error
    for (const secret of ['Jane Client', 'jane@example.com', '9999', 'Client Co']) {
      expect(error.message).not.toContain(secret)
    }
  })
})

describe('the lead description', () => {
  const text = leadDescription(lead)

  it('has the notes, the website, the package and the quote ID', () => {
    expect(text).toContain('Customer notes:\nPlease call after 5pm')
    expect(text).toContain('Website: Website X')
    expect(text).toContain('Request type: Ready-made bundle')
    expect(text).toContain('Package: Growth Bundle')
    expect(text).toContain('Billing: Monthly')
    expect(text).toContain('- SEO — Basic: 350.00 JOD')
    expect(text).toContain('Quote ID: quote_123')
  })

  it('shows one-off and monthly totals on separate lines and never adds them', () => {
    expect(text).toContain('One-off total: 500.00 JOD')
    expect(text).toContain('Monthly total: 350.00 JOD')
    expect(text).not.toContain('850')
  })

  it('leaves out a total that is zero or missing', () => {
    const only = leadDescription({ ...lead, quote: { ...lead.quote, totalOneOff: null, totalMonthly: 0 } })
    expect(only).not.toContain('total')
  })

  it('names a custom quote and an unknown request type', () => {
    expect(leadDescription({ ...lead, source: 'custom-builder' })).toContain('Request type: Custom bundle')
    expect(leadDescription({ ...lead, source: 'something-else' })).toContain('Request type: something-else')
  })

  it('still works with only the basics', () => {
    expect(leadDescription({ source: 'custom-builder' })).toBe(
      'Quote request from Aggregator\nRequest type: Custom bundle'
    )
  })

  it('cuts a very long description short', () => {
    const long = leadDescription({ ...lead, notes: 'n'.repeat(20000) })
    expect(long.length).toBeLessThanOrEqual(9000)
    expect(long.endsWith('…')).toBe(true)
  })
})
