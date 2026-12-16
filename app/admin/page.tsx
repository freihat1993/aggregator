export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'

const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  proposal_sent: 'Proposal Sent',
  closed: 'Closed',
}

const STATUS_BADGE: Record<string, React.CSSProperties> = {
  new: { background: 'rgba(78,195,201,0.15)', color: '#4EC3C9' },
  contacted: { background: 'rgba(255,180,0,0.15)', color: '#ffb400' },
  proposal_sent: { background: 'rgba(62,207,142,0.15)', color: '#3ECF8E' },
  closed: { background: 'rgba(90,90,90,0.3)', color: '#8a8a8a' },
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  // Counts come from the database (audit B-12) — only the 5 recent rows are loaded
  const [grouped, recent] = await Promise.all([
    db.quote.groupBy({ by: ['status'], _count: { _all: true } }),
    db.quote.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
  ])
  const countOf = (status: string) => grouped.find((g) => g.status === status)?._count._all ?? 0

  const total = grouped.reduce((sum, g) => sum + g._count._all, 0)
  const byStatus = {
    new: countOf('new'),
    contacted: countOf('contacted'),
    proposal_sent: countOf('proposal_sent'),
    closed: countOf('closed'),
  }

  const statCards = [
    { label: 'Total Quotes', value: total, accent: '#e8e8e8' },
    { label: 'New', value: byStatus.new, accent: '#4EC3C9' },
    { label: 'Contacted', value: byStatus.contacted, accent: '#ffb400' },
    { label: 'Proposal Sent', value: byStatus.proposal_sent, accent: '#3ECF8E' },
    { label: 'Closed', value: byStatus.closed, accent: '#8a8a8a' },
  ]

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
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
          Dashboard
        </h1>
        <p style={{ color: '#8a8a8a', fontSize: '13px' }}>
          Overview of incoming quote requests
        </p>
      </div>

      {/* Stat cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: '1rem',
          marginBottom: '2.5rem',
        }}
      >
        {statCards.map((card) => (
          <div
            key={card.label}
            style={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '10px',
              padding: '1.25rem 1.5rem',
            }}
          >
            <div
              style={{
                fontSize: '32px',
                fontWeight: 700,
                color: card.accent,
                lineHeight: 1,
                marginBottom: '6px',
              }}
            >
              {card.value}
            </div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#8a8a8a',
              }}
            >
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {/* Recent quotes */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <span className="sec-header">Recent Quotes</span>
          <Link
            href="/admin/quotes"
            style={{
              fontSize: '12px',
              color: '#4EC3C9',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            View all →
          </Link>
        </div>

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
                {['Date', 'Client', 'Company', 'Status'].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: '0.75rem 1rem',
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
              {recent.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    style={{ padding: '2rem', textAlign: 'center', color: '#5a5a5a', fontSize: '13px' }}
                  >
                    No quotes yet
                  </td>
                </tr>
              )}
              {recent.map((q, i) => (
                <tr
                  key={q.id}
                  style={{
                    borderBottom: i < recent.length - 1 ? '1px solid #1f1f1f' : 'none',
                    background: i % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent',
                  }}
                >
                  <td style={{ padding: '0.75rem 1rem', fontSize: '12px', color: '#8a8a8a', whiteSpace: 'nowrap' }}>
                    {new Date(q.createdAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td style={{ padding: '0.75rem 1rem', fontSize: '13px', color: '#e8e8e8' }}>
                    <Link
                      href={`/admin/quotes/${q.id}`}
                      style={{ color: '#e8e8e8', textDecoration: 'none', fontWeight: 600 }}
                    >
                      {q.clientName}
                    </Link>
                  </td>
                  <td style={{ padding: '0.75rem 1rem', fontSize: '13px', color: '#8a8a8a' }}>
                    {q.clientCompany ?? '—'}
                  </td>
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <span
                      style={{
                        ...STATUS_BADGE[q.status] ?? {},
                        display: 'inline-block',
                        padding: '2px 10px',
                        borderRadius: '20px',
                        fontSize: '11px',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                      }}
                    >
                      {STATUS_LABELS[q.status] ?? q.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
