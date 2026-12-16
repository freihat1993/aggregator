export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import BundleToggles from './BundleToggles'

export default async function AdminBundlesPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const bundles = await db.bundle.findMany({
    orderBy: { name: 'asc' },
    include: {
      pricing: true,
      items: { orderBy: { order: 'asc' } },
    },
  })

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '2rem' }}>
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
            Bundles
          </h1>
          <p style={{ color: '#8a8a8a', fontSize: '13px' }}>
            {bundles.length} bundle{bundles.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link
          href="/admin/bundles/new"
          className="btn-teal-solid"
          style={{ padding: '0.6rem 1.25rem', fontSize: '12px', textDecoration: 'none' }}
        >
          + New Bundle
        </Link>
      </div>

      {/* Table */}
      <div
        style={{
          background: '#1a1a1a',
          border: '1px solid #2a2a2a',
          borderRadius: '10px',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #2a2a2a' }}>
              {['Icon', 'Name', 'Tag', 'Cycles', 'Items', 'Featured', 'Active', 'Actions'].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: '0.7rem 1rem',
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
              ))}
            </tr>
          </thead>
          <tbody>
            {bundles.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#5a5a5a', fontSize: '13px' }}>
                  No bundles yet
                </td>
              </tr>
            )}
            {bundles.map((bundle, i) => (
              <tr
                key={bundle.id}
                style={{
                  borderBottom: i < bundles.length - 1 ? '1px solid #1f1f1f' : 'none',
                  background: i % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent',
                }}
              >
                <td style={{ padding: '0.7rem 1rem', fontSize: '22px' }}>{bundle.icon}</td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#e8e8e8' }}>{bundle.name}</div>
                  <div style={{ fontSize: '11px', color: '#8a8a8a', marginTop: '1px' }}>{bundle.tagline}</div>
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <span
                    style={{
                      background: bundle.tagColor + '22',
                      color: bundle.tagColor,
                      border: `1px solid ${bundle.tagColor}44`,
                      borderRadius: '4px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '0.05em',
                    }}
                  >
                    {bundle.tag}
                  </span>
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a' }}>
                  {bundle.cycles.join(', ')}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '13px', color: '#8a8a8a', textAlign: 'center' }}>
                  {bundle.items.length}
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <BundleToggles bundleId={bundle.id} field="featured" value={bundle.featured} />
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <BundleToggles bundleId={bundle.id} field="active" value={bundle.active} />
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <Link
                    href={`/admin/bundles/${bundle.id}`}
                    style={{ fontSize: '12px', color: '#4EC3C9', textDecoration: 'none', fontWeight: 600 }}
                  >
                    Edit →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
