export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import BundleForm from '../BundleForm'

export default async function EditBundlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUsableId(id)) notFound()
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const [bundle, categories] = await Promise.all([
    db.bundle.findUnique({
      where: { id: id },
      include: {
        items: { orderBy: { order: 'asc' } },
        pricing: true,
      },
    }),
    db.category.findMany({
      where: { active: true },
      orderBy: { order: 'asc' },
      include: {
        services: {
          where: { active: true },
          orderBy: { order: 'asc' },
          include: {
            tiers: {
              orderBy: { order: 'asc' },
              include: { pricing: true },
            },
          },
        },
      },
    }),
  ])

  if (!bundle) notFound()

  const initialData = {
    name: bundle.name,
    tagline: bundle.tagline,
    icon: bundle.icon,
    tag: bundle.tag,
    tagColor: bundle.tagColor,
    featured: bundle.featured,
    active: bundle.active,
    cycles: bundle.cycles,
    items: bundle.items.map((item) => ({
      label: item.label,
      price: item.price,
      type: item.type,
      order: item.order,
    })),
    pricing: bundle.pricing
      ? {
          bundlePrice: bundle.pricing.bundlePrice,
          originalPrice: bundle.pricing.originalPrice,
          annualMonthly: bundle.pricing.annualMonthly,
          annualSavingsPerMonth: bundle.pricing.annualSavingsPerMonth,
          oneOffPrice: bundle.pricing.oneOffPrice,
          monthlyPrice: bundle.pricing.monthlyPrice,
          savings: bundle.pricing.savings,
          commitment: bundle.pricing.commitment,
        }
      : {},
  }

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/bundles" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Bundles
        </Link>
        <div style={{ marginTop: '0.75rem' }}>
          <h1
            style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#e8e8e8',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            Edit Bundle
          </h1>
          <p style={{ color: '#8a8a8a', fontSize: '13px', marginTop: '2px' }}>
            {bundle.icon} {bundle.name}
          </p>
        </div>
      </div>

      <BundleForm mode="edit" bundleId={bundle.id} initialData={initialData} categories={categories} />
    </div>
  )
}
