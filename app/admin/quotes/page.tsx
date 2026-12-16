export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { cycleLabel } from '@/lib/pricing'
import { quoteListQuerySchema } from '@/lib/validation/quote'

const PAGE_SIZE = 25

const STATUSES = ['all', 'new', 'contacted', 'proposal_sent', 'closed'] as const

const STATUS_LABELS: Record<string, string> = {
  all: 'All',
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

export default async function AdminQuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>
}) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  // Same parsing as GET /api/quotes: unknown status -> all, page clamped
  const { status, page: requestedPage } = quoteListQuerySchema.parse(await searchParams)
  const activeStatus = status ?? 'all'
  const where = status ? { status } : undefined

  // One page at a time (audit B-12)
  const total = await db.quote.count({ where })
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(requestedPage, pageCount)
  const quotes = await db.quote.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: { website: { select: { name: true } } },
  })
  const pageHref = (p: number) => {
    const qs = new URLSearchParams()
    if (status) qs.set('status', status)
    if (p > 1) qs.set('page', String(p))
    const s = qs.toString()
    return s ? `/admin/quotes?${s}` : '/admin/quotes'
  }

  return (
    <div>
      {/* Header */}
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
          Quotes
        </h1>
        <p style={{ color: '#8a8a8a', fontSize: '13px' }}>
          {total} {activeStatus === 'all' ? 'total' : STATUS_LABELS[activeStatus]} quote
          {total !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Status filter tabs */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={s === 'all' ? '/admin/quotes' : `/admin/quotes?status=${s}`}
            style={{
              padding: '0.4rem 0.9rem',
              borderRadius: '5px',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              textDecoration: 'none',
              border: '1px solid',
              borderColor: activeStatus === s ? '#4EC3C9' : '#2a2a2a',
              background: activeStatus === s ? 'rgba(78,195,201,0.1)' : '#1a1a1a',
              color: activeStatus === s ? '#4EC3C9' : '#8a8a8a',
              transition: 'all 0.15s',
            }}
          >
            {STATUS_LABELS[s]}
          </Link>
        ))}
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
              {[
                'Date',
                'Client',
                'Company',
                'Email',
                'Website',
                'Type',
                'Billing',
                'One-Off',
                'Monthly',
                'Status',
              ].map((h) => (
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
                    whiteSpace: 'nowrap',
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {quotes.length === 0 && (
              <tr>
                <td
                  colSpan={10}
                  style={{
                    padding: '3rem',
                    textAlign: 'center',
                    color: '#5a5a5a',
                    fontSize: '13px',
                  }}
                >
                  No quotes found
                </td>
              </tr>
            )}
            {quotes.map((q, i) => (
              <tr
                key={q.id}
                style={{
                  borderBottom: i < quotes.length - 1 ? '1px solid #1f1f1f' : 'none',
                  background: i % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent',
                  transition: 'background 0.1s',
                }}
              >
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a', whiteSpace: 'nowrap' }}>
                  {new Date(q.createdAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <Link
                    href={`/admin/quotes/${q.id}`}
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#e8e8e8',
                      textDecoration: 'none',
                    }}
                  >
                    {q.clientName}
                  </Link>
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '13px', color: '#8a8a8a' }}>
                  {q.clientCompany ?? '—'}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a' }}>
                  {q.clientEmail}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a' }}>
                  {q.website?.name ?? '—'}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a' }}>
                  {q.bundleId ? 'Bundle' : 'Custom'}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#8a8a8a' }}>
                  {cycleLabel(q.billingCycle) ?? '—'}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#e8e8e8' }}>
                  {q.totalOneOff != null ? `${q.totalOneOff.toLocaleString()} JOD` : '—'}
                </td>
                <td style={{ padding: '0.7rem 1rem', fontSize: '12px', color: '#e8e8e8' }}>
                  {q.totalMonthly != null ? `${q.totalMonthly.toLocaleString()} JOD` : '—'}
                </td>
                <td style={{ padding: '0.7rem 1rem' }}>
                  <span
                    style={{
                      ...(STATUS_BADGE[q.status] ?? {}),
                      display: 'inline-block',
                      padding: '2px 10px',
                      borderRadius: '20px',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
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

      {pageCount > 1 && (
        <nav
          aria-label="Quote pages"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}
        >
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="back-btn">
              ← Newer
            </Link>
          )}
          <span style={{ fontSize: '12px', color: '#8a8a8a' }}>
            {`Page ${page} of ${pageCount}`}
          </span>
          {page < pageCount && (
            <Link href={pageHref(page + 1)} className="back-btn">
              Older →
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
