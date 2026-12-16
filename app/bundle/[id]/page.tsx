import { notFound } from 'next/navigation'
import Header from '@/components/client/Header'
import BundleCheckout from '@/components/client/BundleCheckout'
import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { findWebsite, offeredBy } from '@/lib/websites'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ site?: string | string[] }>
}

export default async function BundlePage({ params, searchParams }: PageProps) {
  const { id } = await params
  if (!isUsableId(id)) notFound()
  const site = await findWebsite((await searchParams).site)
  const bundle = await db.bundle.findFirst({
    where: { id, ...offeredBy(site) },
    include: { items: { orderBy: { order: 'asc' } }, pricing: true },
  })

  // Deactivated bundles disappear from the public site (audit S-10)
  if (!bundle || !bundle.active) notFound()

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
          Bundle <em style={{ color: 'var(--teal)', fontStyle: 'normal' }}>Checkout</em>
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '560px' }}>
          Review your selected bundle, choose a billing cycle, and request a quote.
        </p>
      </div>

      {/* Checkout */}
      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem' }}>
        <BundleCheckout bundle={bundle} siteSlug={site?.slug} />
      </div>
    </div>
  )
}
