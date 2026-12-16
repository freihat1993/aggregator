import type { Prisma, PrismaClient } from '@prisma/client'

// Create-once helpers so the seed scripts can be re-run safely (audit B-10).
// Services are matched by category + name, bundles by name. Anything already
// present — including rows an admin has since edited or deactivated — is left
// untouched; only missing rows are created.

const counts = { created: 0, skipped: 0 }

export async function createServiceOnce(db: PrismaClient, { data }: { data: Prisma.ServiceUncheckedCreateInput }) {
  const existing = await db.service.findFirst({ where: { categoryId: data.categoryId, name: data.name } })
  if (existing) {
    counts.skipped += 1
    return existing
  }
  counts.created += 1
  return db.service.create({ data })
}

export async function createBundleOnce(db: PrismaClient, { data }: { data: Prisma.BundleCreateInput }) {
  const existing = await db.bundle.findFirst({ where: { name: data.name } })
  if (existing) {
    counts.skipped += 1
    return existing
  }
  counts.created += 1
  return db.bundle.create({ data })
}

export function seedSummary() {
  return `${counts.created} created, ${counts.skipped} already present`
}
