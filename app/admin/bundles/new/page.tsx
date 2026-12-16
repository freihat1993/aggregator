export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import BundleForm from '../BundleForm'

export default async function NewBundlePage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const categories = await db.category.findMany({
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
  })

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/bundles" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Bundles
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
          New Bundle
        </h1>
      </div>

      <BundleForm mode="new" categories={categories} />
    </div>
  )
}
