export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import WebsiteForm from '../WebsiteForm'

export default async function EditWebsitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUsableId(id)) notFound()
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const [website, categories, bundles] = await Promise.all([
    db.website.findUnique({
      where: { id },
      include: { services: { select: { id: true } }, bundles: { select: { id: true } } },
    }),
    db.category.findMany({
      orderBy: { order: 'asc' },
      select: {
        id: true,
        name: true,
        services: { orderBy: { order: 'asc' }, select: { id: true, name: true, active: true } },
      },
    }),
    db.bundle.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, active: true } }),
  ])

  if (!website) notFound()

  const initialData = {
    name: website.name,
    slug: website.slug,
    url: website.url ?? '',
    crmSourceId: website.crmSourceId?.toString() ?? '',
    showAll: website.showAll,
    active: website.active,
    serviceIds: website.services.map((s) => s.id),
    bundleIds: website.bundles.map((b) => b.id),
  }

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/websites" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Websites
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
            Edit Website
          </h1>
          <p style={{ color: '#8a8a8a', fontSize: '13px', marginTop: '2px' }}>{website.name}</p>
        </div>
      </div>

      <WebsiteForm mode="edit" websiteId={website.id} initialData={initialData} categories={categories} bundles={bundles} />
    </div>
  )
}
