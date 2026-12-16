export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import WebsiteForm from '../WebsiteForm'

export default async function NewWebsitePage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const [categories, bundles] = await Promise.all([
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

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/websites" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Websites
        </Link>
        <h1
          style={{
            fontSize: '22px',
            fontWeight: 700,
            color: '#e8e8e8',
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            marginTop: '0.75rem',
          }}
        >
          New Website
        </h1>
      </div>

      <WebsiteForm mode="new" categories={categories} bundles={bundles} />
    </div>
  )
}
