import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inject } from 'vitest'
import { AdminClient } from './helpers'

let db: PrismaClient

function runSeed(script: string, adminPassword: string) {
  const res = spawnSync(
    process.execPath,
    [path.join('node_modules', 'ts-node', 'dist', 'bin.js'), '--project', 'prisma/tsconfig.json', script],
    { env: { ...process.env, DATABASE_URL: inject('databaseUrl'), ADMIN_PASSWORD: adminPassword }, encoding: 'utf8' }
  )
  if (res.status !== 0) throw new Error(`${script} failed:\n${res.stdout}\n${res.stderr}`)
  return res.stdout
}

const snapshot = async () => ({
  services: await db.service.count(),
  tiers: await db.tier.count(),
  bundles: await db.bundle.count(),
  bundleItems: await db.bundleItem.count(),
  categories: await db.category.count(),
  admins: await db.adminUser.count(),
})

beforeAll(() => {
  db = new PrismaClient({ datasourceUrl: inject('databaseUrl') })
})

afterAll(async () => {
  await db.$disconnect()
})

describe('seed scripts are re-runnable (B-10)', () => {
  it('running the main seed again creates nothing and keeps the admin password', async () => {
    const before = await snapshot()
    const out = runSeed('prisma/seed.ts', 'a-completely-different-password')
    expect(out).toContain('0 created')
    expect(await snapshot()).toEqual(before)

    // the existing admin's password was not reset to the new ADMIN_PASSWORD
    expect(await new AdminClient().login()).toBe(true)
    expect(await new AdminClient().login('a-completely-different-password')).toBe(false)
  }, 120_000)

  it('the SM/MM add-on seed creates its service once, then skips it', async () => {
    const first = runSeed('prisma/seed-smm-bundle.ts', 'unused-password-1234')
    const count = await db.service.count({ where: { name: 'SM/MM Bundle' } })
    const second = runSeed('prisma/seed-smm-bundle.ts', 'unused-password-1234')
    expect(first).toContain('1 created')
    expect(second).toContain('0 created, 1 already present')
    expect(await db.service.count({ where: { name: 'SM/MM Bundle' } })).toBe(count)
    expect(count).toBe(1)
  }, 120_000)
})
