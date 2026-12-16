import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

type BundleItem = { label: string; price: number; type: string; order: number }

let admin: AdminClient
let bundle: { id: string; items: BundleItem[] } & Record<string, unknown>
let payload: Record<string, unknown> & { items: BundleItem[] }

beforeAll(async () => {
  admin = await loggedInAdmin()
  bundle = (await admin.api('GET', '/api/bundles')).body[0]
  const { name, tagline, icon, tag, tagColor, featured, active, cycles, pricing } = bundle
  payload = {
    name,
    tagline,
    icon,
    tag,
    tagColor,
    featured,
    active,
    cycles,
    pricing,
    items: bundle.items.map(({ label, price, type, order }) => ({ label, price, type, order })),
  }
})

describe('bundle editing (B-02)', () => {
  it('T15: a failed edit returns 400 and leaves the existing items intact', async () => {
    const bad = await admin.api('PUT', `/api/bundles/${bundle.id}`, {
      ...payload,
      items: [{ label: 'X', price: 'oops', type: 'monthly' }],
    })
    expect(bad.status).toBe(400)
    const after = await admin.api('GET', `/api/bundles/${bundle.id}`)
    expect(after.body.items).toHaveLength(bundle.items.length)
  })

  it('a valid edit replaces the items', async () => {
    const res = await admin.api('PUT', `/api/bundles/${bundle.id}`, {
      ...payload,
      items: [...payload.items, { label: 'Extra line', price: 10, type: 'monthly' }],
    })
    expect(res.status).toBe(200)
    expect(res.body.items).toHaveLength(bundle.items.length + 1)

    // put it back so other tests see the seeded bundle
    expect((await admin.api('PUT', `/api/bundles/${bundle.id}`, payload)).status).toBe(200)
  })

  it('PUT on an unknown bundle -> 404', async () => {
    expect((await admin.api('PUT', '/api/bundles/does-not-exist', payload)).status).toBe(404)
  })

  it('T16: POST with a missing field -> 400', async () => {
    expect((await admin.api('POST', '/api/bundles', { ...payload, tagline: undefined })).status).toBe(400)
  })
})
