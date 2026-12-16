import { db } from './db'
import { WEBSITE_SLUG, WEBSITE_SLUG_MAX } from './validation/website'

// Which services and bundles a customer sees depends on the website link they
// arrived through (/?site=<slug>). No link, or one that is unknown or switched
// off, means the full catalogue.

export type SiteContext = { id: string; name: string; slug: string; showAll: boolean; crmSourceId: number | null }

export async function findWebsite(slug: unknown): Promise<SiteContext | null> {
  if (typeof slug !== 'string' || slug.length > WEBSITE_SLUG_MAX || !WEBSITE_SLUG.test(slug)) return null
  return db.website.findFirst({
    where: { slug, active: true },
    select: { id: true, name: true, slug: true, showAll: true, crmSourceId: true },
  })
}

/** True when the website shows only what was ticked for it. */
export const isRestricted = (site: SiteContext | null) => !!site && !site.showAll

/** Extra `where` for service and bundle queries. */
export function offeredBy(site: SiteContext | null) {
  return site && !site.showAll ? { websites: { some: { id: site.id } } } : {}
}

/** Server-side check that a quote only contains what this website offers. */
export async function websiteOffers(
  site: SiteContext,
  choice: { bundleId?: string; tierIds: string[] }
): Promise<boolean> {
  if (site.showAll) return true
  if (choice.bundleId) {
    return (await db.bundle.count({ where: { id: choice.bundleId, ...offeredBy(site) } })) === 1
  }
  const tierIds = [...new Set(choice.tierIds)]
  const offered = await db.tier.count({ where: { id: { in: tierIds }, service: offeredBy(site) } })
  return offered === tierIds.length
}

/** A message when a website is being given services or bundles that don't exist. */
export async function unknownAssignment(serviceIds: string[], bundleIds: string[]): Promise<string | null> {
  const [services, bundles] = await Promise.all([
    db.service.count({ where: { id: { in: serviceIds } } }),
    db.bundle.count({ where: { id: { in: bundleIds } } }),
  ])
  if (services !== serviceIds.length) return 'One of the selected services no longer exists'
  if (bundles !== bundleIds.length) return 'One of the selected bundles no longer exists'
  return null
}

export const SLUG_TAKEN = 'This link name is already used by another website'

/** Checked up front; the unique index still catches two saves racing each other. */
export async function slugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const existing = await db.website.findUnique({ where: { slug }, select: { id: true } })
  return !!existing && existing.id !== exceptId
}
