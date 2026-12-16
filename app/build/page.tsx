import Header from '@/components/client/Header'
import ServiceBuilder from '@/components/client/ServiceBuilder'
import { db } from '@/lib/db'
import { findWebsite, isRestricted, offeredBy } from '@/lib/websites'

export const dynamic = 'force-dynamic'

export default async function BuildPage({ searchParams }: { searchParams: Promise<{ site?: string | string[] }> }) {
  const site = await findWebsite((await searchParams).site)
  const allCategories = await db.category.findMany({
    where: { active: true },
    orderBy: { order: 'asc' },
    include: {
      services: {
        where: { active: true, ...offeredBy(site) },
        orderBy: { order: 'asc' },
        include: {
          tiers: {
            orderBy: { order: 'asc' },
            include: {
              pricing: true,
              features: { orderBy: { order: 'asc' } },
            },
          },
        },
      },
    },
  })
  const categories = isRestricted(site) ? allCategories.filter((c) => c.services.length > 0) : allCategories

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Header />

      {/* Hero strip */}
      <div
        style={{
          background: 'linear-gradient(135deg, #111 0%, #0a0a0a 60%, #0d1f20 100%)',
          borderBottom: '1px solid var(--border)',
          padding: '2rem 2rem 1.75rem',
        }}
      >
        <h2
          style={{
            fontSize: '28px',
            fontWeight: 900,
            color: '#fff',
            letterSpacing: '-0.01em',
            marginBottom: '0.35rem',
          }}
        >
          Build <em style={{ color: 'var(--teal)', fontStyle: 'normal' }}>My Bundle</em>
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '560px' }}>
          Pick and choose individual services across all categories, select your tier and
          pricing model, and we&apos;ll build a tailored quote for you.
        </p>
      </div>

      {/* Builder */}
      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem' }}>
        <ServiceBuilder categories={categories} siteSlug={site?.slug} />
      </div>
    </div>
  )
}
