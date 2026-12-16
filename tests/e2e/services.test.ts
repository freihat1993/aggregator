import { beforeAll, describe, expect, it } from 'vitest'
import { AdminClient, loggedInAdmin } from './helpers'

type Category = { id: string; services: Array<{ id: string }> }

let admin: AdminClient
let categories: Category[]

beforeAll(async () => {
  admin = await loggedInAdmin()
  categories = (await admin.api('GET', '/api/services')).body
})

const baseService = (categoryId: string) => ({
  categoryId,
  name: 'E2E Service',
  description: 'Created by the e2e suite',
  pricingType: 'monthly',
  serviceType: 'individual',
  active: true,
  order: 99,
})

describe('service editing (B-03)', () => {
  it('T17: changing a service category is saved', async () => {
    const [from, to] = categories
    const created = await admin.api('POST', '/api/services', baseService(from.id))
    expect(created.status).toBe(201)

    const moved = await admin.api('PUT', `/api/services/${created.body.id}`, { ...baseService(to.id), name: 'Moved' })
    expect(moved.status).toBe(200)

    const after = await admin.api('GET', `/api/services/${created.body.id}`)
    expect(after.body.categoryId).toBe(to.id)
    expect(after.body.name).toBe('Moved')
  })

  it('rejects an unknown category, bad enum values and missing names', async () => {
    const id = categories[0].services[0].id
    const unknown = await admin.api('PUT', `/api/services/${id}`, baseService('does-not-exist'))
    const badType = await admin.api('PUT', `/api/services/${id}`, { ...baseService(categories[0].id), pricingType: 'weekly' })
    const noName = await admin.api('POST', '/api/services', { ...baseService(categories[0].id), name: '' })
    expect([unknown.status, badType.status, noName.status]).toEqual([400, 400, 400])
  })

  it('PUT on an unknown service -> 404', async () => {
    expect((await admin.api('PUT', '/api/services/does-not-exist', baseService(categories[0].id))).status).toBe(404)
  })
})
