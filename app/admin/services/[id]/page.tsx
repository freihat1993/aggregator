export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import ServiceEditor from './ServiceEditor'

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUsableId(id)) notFound()
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const [service, categories] = await Promise.all([
    db.service.findUnique({
      where: { id: id },
      include: {
        tiers: {
          orderBy: { order: 'asc' },
          include: {
            pricing: true,
            features: { orderBy: { order: 'asc' } },
          },
        },
      },
    }),
    db.category.findMany({
      orderBy: { order: 'asc' },
      select: { id: true, name: true },
    }),
  ])

  if (!service) notFound()

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/services" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Services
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
            Edit Service
          </h1>
          <p style={{ color: '#8a8a8a', fontSize: '13px', marginTop: '2px' }}>
            {service.name}
          </p>
        </div>
      </div>

      <ServiceEditor service={service} categories={categories} />
    </div>
  )
}
