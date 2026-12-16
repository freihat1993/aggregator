export const dynamic = 'force-dynamic'

import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import QuoteStatusUpdater from './QuoteStatusUpdater'
import { cycleLabel } from '@/lib/pricing'
import { displayItems } from '@/lib/quote-items'

const STATUS_BADGE: Record<string, React.CSSProperties> = {
  new: { background: 'rgba(78,195,201,0.15)', color: '#4EC3C9' },
  contacted: { background: 'rgba(255,180,0,0.15)', color: '#ffb400' },
  proposal_sent: { background: 'rgba(62,207,142,0.15)', color: '#3ECF8E' },
  closed: { background: 'rgba(90,90,90,0.3)', color: '#8a8a8a' },
}

const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  proposal_sent: 'Proposal Sent',
  closed: 'Closed',
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '160px minmax(0, 1fr)',
        gap: '1rem',
        padding: '0.6rem 0',
        borderBottom: '1px solid #1f1f1f',
        alignItems: 'start',
      }}
    >
      <div
        style={{
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: '#5a5a5a',
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: '13px', color: '#e8e8e8', overflowWrap: 'anywhere' }}>{value ||<span style={{ color: '#5a5a5a' }}>—</span>}</div>
    </div>
  )
}

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUsableId(id)) notFound()
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const quote = await db.quote.findUnique({
    where: { id: id },
    include: { website: { select: { name: true } } },
  })
  if (!quote) notFound()

  let bundle: { name: string } | null = null
  if (quote.bundleId) {
    bundle = await db.bundle.findUnique({
      where: { id: quote.bundleId },
      select: { name: true },
    })
  }

  // Sanitised: stored JSON may predate input validation (audit S-09)
  const items = displayItems(quote.customItems)
  const customItems = items.length ? items : null

  return (
    <div>
      {/* Back + header */}
      <div style={{ marginBottom: '1.5rem' }}>
        <Link href="/admin/quotes" className="back-btn" style={{ marginBottom: '1rem', display: 'inline-flex' }}>
          ← Back to Quotes
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.75rem' }}>
          <h1
            style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#e8e8e8',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              minWidth: 0,
              overflowWrap: 'anywhere',
            }}
          >
            Quote — {quote.clientName}
          </h1>
          <span
            style={{
              ...(STATUS_BADGE[quote.status] ?? {}),
              display: 'inline-block',
              padding: '3px 12px',
              borderRadius: '20px',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            {STATUS_LABELS[quote.status] ?? quote.status}
          </span>
        </div>
      </div>

      {/* Details beside a 320px status column; the status column drops below
          once the details would get narrower than 420px (no media query needed) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start' }}>
        {/* Main details */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: '999 1 0', minWidth: 'min(420px, 100%)' }}>
          {/* Client info */}
          <div
            style={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '10px',
              padding: '1.5rem',
            }}
          >
            <div className="sec-header" style={{ marginBottom: '1rem', display: 'inline-block' }}>
              Client Info
            </div>
            <InfoRow label="Name" value={quote.clientName} />
            <InfoRow label="Email" value={<a href={`mailto:${quote.clientEmail}`} style={{ color: '#4EC3C9', textDecoration: 'none' }}>{quote.clientEmail}</a>} />
            <InfoRow label="Company" value={quote.clientCompany} />
            <InfoRow label="Phone" value={quote.phone} />
          </div>

          {/* Quote details */}
          <div
            style={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '10px',
              padding: '1.5rem',
            }}
          >
            <div className="sec-header" style={{ marginBottom: '1rem', display: 'inline-block' }}>
              Quote Details
            </div>
            <InfoRow label="Website" value={quote.website?.name} />
            <InfoRow label="Type" value={bundle ? 'Pre-built Bundle' : 'Custom Build'} />
            {bundle && <InfoRow label="Bundle" value={bundle.name} />}
            <InfoRow label="Billing Cycle" value={cycleLabel(quote.billingCycle)} />
            <InfoRow
              label="One-Off Total"
              value={
                quote.totalOneOff != null ? (
                  <span style={{ fontWeight: 700, fontSize: '15px' }}>
                    {quote.totalOneOff.toLocaleString()} JOD
                  </span>
                ) : null
              }
            />
            <InfoRow
              label="Monthly Total"
              value={
                quote.totalMonthly != null ? (
                  <span style={{ fontWeight: 700, fontSize: '15px' }}>
                    {quote.totalMonthly.toLocaleString()} JOD/mo
                  </span>
                ) : null
              }
            />
            {quote.notes && <InfoRow label="Notes" value={<span style={{ color: '#8a8a8a', fontStyle: 'italic', whiteSpace: 'pre-wrap' }}>{quote.notes}</span>} />}
          </div>

          {/* Custom items */}
          {customItems && customItems.length > 0 && (
            <div
              style={{
                background: '#1a1a1a',
                border: '1px solid #2a2a2a',
                borderRadius: '10px',
                padding: '1.5rem',
              }}
            >
              <div className="sec-header" style={{ marginBottom: '1rem', display: 'inline-block' }}>
                Selected Services
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #2a2a2a' }}>
                      {['Service', 'Tier', 'Price', 'Type'].map((h) => (
                        <th
                          key={h}
                          style={{
                            padding: '0.5rem 0.75rem',
                            textAlign: 'left',
                            fontSize: '10px',
                            fontWeight: 700,
                            letterSpacing: '0.1em',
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
                    {customItems.map((item, i) => (
                      <tr
                        key={i}
                        style={{ borderBottom: i < customItems!.length - 1 ? '1px solid #1f1f1f' : 'none' }}
                      >
                        <td style={{ padding: '0.6rem 0.75rem', fontSize: '13px', color: '#e8e8e8' }}>
                          {item.label}
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', fontSize: '12px', color: '#8a8a8a' }}>
                          {item.tierLabel ?? '—'}
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', fontSize: '13px', color: '#e8e8e8', fontWeight: 600 }}>
                          {item.price != null ? `${item.price.toLocaleString()} JOD` : '—'}
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', fontSize: '12px', color: '#8a8a8a' }}>
                          {item.kind ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar: status + meta */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flex: '1 1 320px' }}>
          {/* Status updater */}
          <div
            style={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '10px',
              padding: '1.25rem',
            }}
          >
            <QuoteStatusUpdater quoteId={quote.id} currentStatus={quote.status} />
          </div>

          {/* Meta */}
          <div
            style={{
              background: '#1a1a1a',
              border: '1px solid #2a2a2a',
              borderRadius: '10px',
              padding: '1.25rem',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#4EC3C9',
                marginBottom: '0.75rem',
              }}
            >
              Meta
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div>
                <div style={{ fontSize: '10px', color: '#5a5a5a', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>
                  Quote ID
                </div>
                <div style={{ fontSize: '11px', color: '#8a8a8a', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                  {quote.id}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', color: '#5a5a5a', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>
                  Created
                </div>
                <div style={{ fontSize: '12px', color: '#8a8a8a' }}>
                  {new Date(quote.createdAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '10px', color: '#5a5a5a', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>
                  Updated
                </div>
                <div style={{ fontSize: '12px', color: '#8a8a8a' }}>
                  {new Date(quote.updatedAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              {quote.crmLeadId && (
                <div>
                  <div style={{ fontSize: '10px', color: '#5a5a5a', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>
                    CRM Lead ID
                  </div>
                  <div style={{ fontSize: '11px', color: '#3ECF8E', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    {quote.crmLeadId}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
