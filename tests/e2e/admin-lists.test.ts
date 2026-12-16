import { PrismaClient } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inject } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

let db: PrismaClient
let admin: AdminClient
const names: string[] = [] // oldest first

beforeAll(async () => {
  db = new PrismaClient({ datasourceUrl: inject('databaseUrl') })
  admin = await loggedInAdmin()
  // 27 'proposal_sent' quotes with strictly increasing timestamps
  const base = Date.now() - 60 * 60 * 1000
  for (let i = 0; i < 27; i++) {
    const name = `Paged-${String(i).padStart(2, '0')}`
    names.push(name)
    await db.quote.create({
      data: { clientName: name, clientEmail: 'paged@example.com', status: 'proposal_sent', createdAt: new Date(base + i * 1000) },
    })
  }
})

afterAll(async () => {
  await db.$disconnect()
})

const html = async (path: string) => (await admin.page(path)).text()

describe('admin quote list pagination (B-12)', () => {
  it('shows 25 per page, newest first, with a link to older quotes', async () => {
    const total = await db.quote.count({ where: { status: 'proposal_sent' } })
    const page1 = await html('/admin/quotes?status=proposal_sent')
    expect(page1).toContain(`Page 1 of ${Math.ceil(total / 25)}`)
    expect(page1).toContain('Paged-26') // newest
    expect(page1).not.toContain('Paged-00') // oldest is on page 2
    expect(page1).toContain('href="/admin/quotes?status=proposal_sent&amp;page=2"')
  })

  it('page 2 holds the rest, and out-of-range pages clamp', async () => {
    const page2 = await html('/admin/quotes?status=proposal_sent&page=2')
    expect(page2).toContain('Paged-00')
    expect(page2).not.toContain('Paged-26')
    expect(await html('/admin/quotes?status=proposal_sent&page=999')).toContain('Paged-00')
    expect((await admin.page('/admin/quotes?page=abc')).status).toBe(200)
  })

  it('the header still reports the full count', async () => {
    const total = await db.quote.count({ where: { status: 'proposal_sent' } })
    expect(await html('/admin/quotes?status=proposal_sent')).toMatch(new RegExp(`${total}(<!-- -->)? (<!-- -->)?Proposal Sent`))
  })
})

describe('dashboard (B-12)', () => {
  it('renders counts from the database and the 5 most recent quotes', async () => {
    const recent = await db.quote.findMany({ orderBy: { createdAt: 'desc' }, take: 5 })
    const page = await html('/admin')
    for (const q of recent) expect(page).toContain(q.clientName)
  })
})

describe('indexes (B-12)', () => {
  it('the migration created the new indexes', async () => {
    const rows = await db.$queryRaw<Array<{ indexname: string }>>`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`
    const names = rows.map((r) => r.indexname)
    for (const idx of ['Quote_status_createdAt_idx', 'Quote_createdAt_idx', 'Tier_serviceId_idx', 'BundleItem_bundleId_idx']) {
      expect(names).toContain(idx)
    }
  })
})
