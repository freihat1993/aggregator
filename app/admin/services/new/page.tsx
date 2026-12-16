export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import ServiceForm from './ServiceForm'

export default async function NewServicePage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const categories = await db.category.findMany({
    orderBy: { order: 'asc' },
    select: { id: true, name: true },
  })

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/services" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Services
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
          New Service
        </h1>
      </div>

      <div
        style={{
          background: '#1a1a1a',
          border: '1px solid #2a2a2a',
          borderRadius: '10px',
          padding: '2rem',
          maxWidth: '700px',
        }}
      >
        <ServiceForm categories={categories} />
      </div>
    </div>
  )
}
