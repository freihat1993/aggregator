import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inject } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

// Rows written before the audit fixes, planted straight into the database
let db: PrismaClient
let admin: AdminClient

beforeAll(async () => {
  db = new PrismaClient({ datasourceUrl: inject('databaseUrl') })
  admin = await loggedInAdmin()
})

afterAll(async () => {
  await db.$disconnect()
})

const legacyQuote = (data: Record<string, unknown>) =>
  db.quote.create({ data: { clientName: 'Legacy', clientEmail: 'legacy@example.com', ...data } })

describe('admin quote page with pre-validation data (S-09, B-11)', () => {
  it('S-09: junk customItems no longer crash the page', async () => {
    const q = await legacyQuote({
      customItems: [null, 'text', 42, ['nested'], { label: { evil: true }, price: 'NaN' }, { label: 'Real line', price: 100, type: 'monthly' }],
    })
    const res = await admin.page(`/admin/quotes/${q.id}`)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('Real line')
  })

  it('S-09: a non-array customItems value renders too', async () => {
    const q = await legacyQuote({ customItems: { a: { label: 'From object', price: 5, type: 'one-off' } } })
    const res = await admin.page(`/admin/quotes/${q.id}`)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('From object')
  })

  it('B-11: old builder quotes show the tier taken from the label', async () => {
    const q = await legacyQuote({ customItems: [{ label: 'SEO Optimization — Premium', price: 900, type: 'monthly' }] })
    const html = await (await admin.page(`/admin/quotes/${q.id}`)).text()
    expect(html).toMatch(/SEO Optimization — Premium[\s\S]*?Premium/)
  })
})

describe('billing-cycle data migration (B-05)', () => {
  it('rewrites old display labels to cycle keys', async () => {
    const rows = await Promise.all(
      ['Annual (billed yearly)', 'Monthly', 'One-Time', 'Something else'].map((billingCycle) => legacyQuote({ billingCycle }))
    )
    const sql = readFileSync('prisma/migrations/20261007000000_quote_billing_cycle_keys/migration.sql', 'utf8')
    const statements = sql.replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)
    for (const statement of statements) {
      await db.$executeRawUnsafe(statement)
    }
    const after = await db.quote.findMany({ where: { id: { in: rows.map((r) => r.id) } }, orderBy: { createdAt: 'asc' } })
    expect(after.map((r) => r.billingCycle).sort()).toEqual(['Something else', 'annual', 'monthly', 'one-off'])
  })
})
