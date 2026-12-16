import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { loggedInAdmin, postQuote } from './helpers'

const uniqueEmail = (tag: string) => `${tag}-${randomBytes(4).toString('hex')}@example.com`

// Contact details only — pricing scenarios are in the S-04 block below
const valid = () => ({
  clientName: 'Test Client',
  clientEmail: uniqueEmail('client'),
})

describe('POST /api/quotes — validation (S-03)', () => {
  it('T01/T06: saves a valid quote and returns 200 even though the email provider fails (B-04)', async () => {
    const r = await postQuote(valid())
    expect(r.status).toBe(200)
    expect(r.body.quoteId).toBeTruthy()
  })

  it.each([
    ['T02 missing name', { clientName: '' }],
    ['T03 invalid email', { clientEmail: 'not-an-email' }],
    ['T07 wrong type for a field', { customItems: [{ tierId: 42, model: 'monthly' }] }],
    ['notes over 5000 chars', { notes: 'x'.repeat(5001) }],
    ['more than 50 custom items', { customItems: Array(51).fill({ tierId: 'x', model: 'monthly' }) }],
    ['S-09 customItems: [null]', { customItems: [null] }],
    ['unknown bundleId', { bundleId: 'does-not-exist' }],
    ['unknown tierId', { customItems: [{ tierId: 'does-not-exist', model: 'monthly' }] }],
    ['unknown pricing model', { customItems: [{ tierId: 'x', model: 'weekly' }] }],
    ['B-05 display label instead of a cycle key', { billingCycle: 'Annual (billed yearly)' }],
  ])('%s -> 400', async (_name, patch) => {
    expect((await postQuote({ ...valid(), ...patch })).status).toBe(400)
  })

  it('T08: malformed JSON -> 400', async () => {
    expect((await postQuote(null, { raw: '{"clientName":' })).status).toBe(400)
  })

  it('T09: 2 MB body -> 413', async () => {
    expect((await postQuote({ ...valid(), notes: 'x'.repeat(2 * 1024 * 1024) })).status).toBe(413)
  })

  it('honeypot: returns a fake success and stores nothing', async () => {
    const email = uniqueEmail('bot')
    const r = await postQuote({ ...valid(), clientEmail: email, website: 'http://spam.example' })
    expect(r.status).toBe(200)
    expect(r.body.quoteId).toBeUndefined()

    const admin = await loggedInAdmin()
    const list = await admin.api('GET', '/api/quotes?limit=100')
    expect(list.body.quotes.some((q: { clientEmail: string }) => q.clientEmail === email)).toBe(false)
  })
})

describe('POST /api/quotes — rate limits (S-03)', () => {
  it('per IP: the 6th quote within 10 minutes -> 429', async () => {
    const ip = '10.250.250.250'
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) statuses.push((await postQuote({ ...valid() }, { ip })).status)
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
  })

  it('per email (case-insensitive): the 6th quote within a day -> 429', async () => {
    const email = uniqueEmail('Repeat')
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) {
      const variant = i % 2 ? email.toUpperCase() : email
      statuses.push((await postQuote({ ...valid(), clientEmail: variant })).status)
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
  })
})
