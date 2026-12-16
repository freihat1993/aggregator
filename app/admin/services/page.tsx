export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function AdminServicesPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const categories = await db.category.findMany({
    orderBy: { order: 'asc' },
    include: {
      services: {
        orderBy: { order: 'asc' },
        include: {
          tiers: { select: { id: true } },
        },
      },
    },
  })

  return (
    <div>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: '2rem',
        }}
      >
        <div>
          <h1
            style={{
              fontSize: '22px',
              fontWeight: 700,
              color: '#e8e8e8',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              marginBottom: '4px',
            }}
          >
            Services
          </h1>
          <p style={{ color: '#8a8a8a', fontSize: '13px' }}>
            {categories.reduce((acc, c) => acc + c.services.length, 0)} services across{' '}
            {categories.length} categories
          </p>
        </div>
        <Link
          href="/admin/services/new"
          className="btn-teal-solid"
          style={{ padding: '0.6rem 1.25rem', fontSize: '12px', textDecoration: 'none' }}
        >
          + New Service
        </Link>
      </div>

      {/* Categories */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {categories.map((category) => (
          <div key={category.id}>
            <div className="sec-header" style={{ marginBottom: '0.75rem', display: 'inline-block' }}>
              {category.name}
            </div>

            <div
              style={{
                background: '#1a1a1a',
                border: '1px solid #2a2a2a',
                borderRadius: '10px',
                overflowX: 'auto',
              }}
            >
              {category.services.length === 0 ? (
                <div
                  style={{
                    padding: '1.5rem',
                    textAlign: 'center',
                    color: '#5a5a5a',
                    fontSize: '13px',
                  }}
                >
                  No services in this category
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #2a2a2a' }}>
                      {['Name', 'Pricing Type', 'Service Type', 'Tiers', 'Active', ''].map(
                        (h) => (
                          <th
                            key={h}
                            style={{
                              padding: '0.65rem 1rem',
                              textAlign: 'left',
                              fontSize: '10px',
                              fontWeight: 700,
                              letterSpacing: '0.12em',
                              textTransform: 'uppercase',
                              color: '#4EC3C9',
                            }}
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {category.services.map((service, i) => (
                      <tr
                        key={service.id}
                        style={{
                          borderBottom:
                            i < category.services.length - 1 ? '1px solid #1f1f1f' : 'none',
                          background: i % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '0.65rem 1rem', fontSize: '13px', fontWeight: 600, color: '#e8e8e8' }}>
                          {service.name}
                        </td>
                        <td style={{ padding: '0.65rem 1rem' }}>
                          <span
                            style={{
                              background: '#222',
                              border: '1px solid #2a2a2a',
                              borderRadius: '4px',
                              padding: '2px 8px',
                              fontSize: '11px',
                              color: '#8a8a8a',
                              fontFamily: 'monospace',
                            }}
                          >
                            {service.pricingType}
                          </span>
                        </td>
                        <td style={{ padding: '0.65rem 1rem' }}>
                          <span
                            style={{
                              background: '#222',
                              border: '1px solid #2a2a2a',
                              borderRadius: '4px',
                              padding: '2px 8px',
                              fontSize: '11px',
                              color: '#8a8a8a',
                              fontFamily: 'monospace',
                            }}
                          >
                            {service.serviceType}
                          </span>
                        </td>
                        <td style={{ padding: '0.65rem 1rem', fontSize: '13px', color: '#8a8a8a', textAlign: 'center' }}>
                          {service.tiers.length}
                        </td>
                        <td style={{ padding: '0.65rem 1rem' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: service.active ? '#3ECF8E' : '#3a3a3a',
                            }}
                          />
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>
                          <Link
                            href={`/admin/services/${service.id}`}
                            style={{
                              fontSize: '12px',
                              color: '#4EC3C9',
                              textDecoration: 'none',
                              fontWeight: 600,
                            }}
                          >
                            Edit →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
