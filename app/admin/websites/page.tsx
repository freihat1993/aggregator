export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import BundleToggles from '../bundles/BundleToggles'
import CopyLink from './CopyLink'

export default async function AdminWebsitesPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const websites = await db.website.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { services: true, bundles: true, quotes: true } } },
  })
  const baseUrl = (process.env.NEXTAUTH_URL ?? '').replace(/\/+$/, '')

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
            Websites
          </h1>
          <p style={{ color: '#8a8a8a', fontSize: '13px' }}>
            {websites.length} website{websites.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Link
          href="/admin/websites/new"
          className="btn-teal-solid"
          style={{ padding: '0.6rem 1.25rem', fontSize: '12px', textDecoration: 'none' }}
        >
          + New Website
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
              {['Website', 'Button Link', 'Shows', 'Quotes', 'Active', 'Actions'].map((h) => (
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
            {websites.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#5a5a5a', fontSize: '13px' }}>
                  No websites yet
                </td>
              </tr>
            )}
            {websites.map((website, i) => (
              <tr
                key={website.id}
                style={{
                  borderBottom: i < websites.length - 1 ? '1px solid #1f1f1f' : 'none',
                  background: i % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent',
                }}
              >
                <td style={{ padding: '0.7rem 1rem' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#e8e8e8' }}>{website.name}</div>
                  {website.url && (
                    <div style={{ fontSize: '11px', color: '#8a8a8a', marginTop: '1px', overflowWrap: 'anywhere' }}>{website.url}</div>
                  )}
                  <div style={{ fontSize: '11px', color: website.crmSourceId ? '#8a8a8a' : '#5a5a5a', marginTop: '1px' }}>
                    {website.crmSourceId ? `CRM source ${website.crmSourceId}` : 'No CRM source'}
                  </div>
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <CopyLink link={`${baseUrl}/?site=${website.slug}`} />
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a', whiteSpace: 'nowrap' }}>
                  {website.showAll
                    ? 'Everything'
                    : `${website._count.services} service${website._count.services !== 1 ? 's' : ''}, ${website._count.bundles} bundle${website._count.bundles !== 1 ? 's' : ''}`}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '13px', color: '#8a8a8a', textAlign: 'center' }}>
                  {website._count.quotes}
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <BundleToggles bundleId={website.id} field="active" value={website.active} apiBase="/api/websites" />
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <Link
                    href={`/admin/websites/${website.id}`}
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
