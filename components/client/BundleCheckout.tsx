'use client'

import { useState } from 'react'
import Link from 'next/link'
import { fmtJOD, siteHref } from '@/lib/utils'
import { annualLinePrices, bundleTotals, cycleLabel, type BillingCycle } from '@/lib/pricing'
import QuoteModal from './QuoteModal'

interface BundleItem {
  id: string
  bundleId: string
  label: string
  price: number
  type: string
  order: number
}

interface BundlePricing {
  id: string
  bundleId: string
  bundlePrice: number | null
  originalPrice: number | null
  annualMonthly: number | null
  annualSavingsPerMonth: number | null
  oneOffPrice: number | null
  monthlyPrice: number | null
  savings: number | null
  commitment: string | null
}

interface Bundle {
  id: string
  name: string
  tagline: string
  icon: string
  tag: string
  tagColor: string
  featured: boolean
  active: boolean
  cycles: string[]
  items: BundleItem[]
  pricing: BundlePricing | null
}

interface BundleCheckoutProps {
  bundle: Bundle
  siteSlug?: string
}


export default function BundleCheckout({ bundle, siteSlug }: BundleCheckoutProps) {
  const p = bundle.pricing

  // Determine initial cycle
  const getInitialCycle = (): BillingCycle => {
    if (bundle.cycles.includes('monthly')) return 'monthly'
    if (bundle.cycles.includes('annual')) return 'annual'
    return 'one-off'
  }

  const [cycle, setCycle] = useState<BillingCycle>(getInitialCycle())
  const [showModal, setShowModal] = useState(false)

  const hasMonthly = bundle.cycles.includes('monthly')
  const hasAnnual = bundle.cycles.includes('annual')
  const hasOneOff = bundle.cycles.includes('one-off') || !!(p?.oneOffPrice)

  const oneOffItems = bundle.items.filter((i) => i.type === 'one-off')
  const monthlyItems = bundle.items.filter((i) => i.type === 'monthly')

  // Totals for the order summary — same function the quote API uses (lib/pricing)
  const { oneOffTotal, monthlyTotal, savingsPerMonth, annualTotal } = bundleTotals(bundle, cycle)

  // Annual mode: each monthly line shows its share of the discounted price,
  // so the lines add up to the annual total (audit B-07)
  const annualSplit =
    cycle === 'annual' && p?.annualMonthly
      ? annualLinePrices(monthlyItems.map((i) => i.price), p.annualMonthly)
      : null

  const cycleText = cycleLabel(cycle)

  // Build summary for QuoteModal
  const modalItems = bundle.items.map((item) => ({
    label: item.label,
    price: item.price,
    type: item.type,
  }))

  return (
    <>
      {/* Back button + topbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1.5rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <Link href={siteHref('/', siteSlug)} className="back-btn">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back to Bundles
        </Link>
        <div
          style={{
            fontSize: '13px',
            fontWeight: 700,
            color: '#fff',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          Bundle Checkout
        </div>
      </div>

      {/* Two-column layout */}
      <div
        style={{
          display: 'flex',
          gap: '1.5rem',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
        }}
      >
        {/* LEFT column */}
        <div style={{ flex: '1 1 65%', minWidth: 0 }}>

          {/* Bundle header card */}
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '1.75rem',
              marginBottom: '1.25rem',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Top teal gradient bar */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '2px',
                background: 'linear-gradient(90deg, var(--teal), transparent)',
              }}
            />
            <div style={{ fontSize: '32px', marginBottom: '0.6rem' }}>{bundle.icon}</div>
            <span
              style={{
                display: 'inline-block',
                fontSize: '9px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '3px',
                background: bundle.tagColor,
                color: '#000',
                marginBottom: '0.75rem',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              {bundle.tag}
            </span>
            <div
              style={{
                fontSize: '22px',
                fontWeight: 900,
                color: '#fff',
                marginBottom: '0.35rem',
              }}
            >
              {bundle.name}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
              {bundle.tagline}
            </div>
          </div>

          {/* Billing cycle selector */}
          {(hasMonthly || hasAnnual || hasOneOff) && (
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
                padding: '1.5rem',
                marginBottom: '1.25rem',
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'var(--teal)',
                  marginBottom: '1rem',
                }}
              >
                {p?.oneOffPrice && (hasMonthly || hasAnnual)
                  ? 'Select Billing Cycle for Recurring Services'
                  : hasOneOff && !hasMonthly && !hasAnnual
                  ? 'Billing'
                  : 'Select Billing Cycle'}
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {/* One-off only */}
                {hasOneOff && !hasMonthly && !hasAnnual && (
                  <div
                    className="billing-option active"
                    style={{ cursor: 'default' }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        background: 'var(--teal)',
                        border: '1.5px solid var(--teal)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        color: '#000',
                      }}
                    >
                      ✓
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginBottom: '0.3rem' }}>
                      One-Time Payment
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 900, color: '#fff', marginBottom: '0.2rem' }}>
                      {fmtJOD(p?.bundlePrice ?? p?.oneOffPrice ?? 0)}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Single payment, no recurring fees
                    </div>
                  </div>
                )}

                {/* Monthly option */}
                {(hasMonthly || (p?.oneOffPrice && hasMonthly)) && (
                  <div
                    className={`billing-option${cycle === 'monthly' ? ' active' : ''}`}
                    onClick={() => setCycle('monthly')}
                    style={{ cursor: 'pointer' }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        border: cycle === 'monthly' ? 'none' : '1.5px solid var(--border)',
                        background: cycle === 'monthly' ? 'var(--teal)' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        color: cycle === 'monthly' ? '#000' : 'transparent',
                        transition: 'all 0.15s',
                      }}
                    >
                      ✓
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginBottom: '0.3rem' }}>
                      Monthly
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 900, color: '#fff', marginBottom: '0.2rem' }}>
                      {fmtJOD(p?.bundlePrice ?? p?.monthlyPrice ?? 0)}
                      <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-muted)' }}>
                        /mo
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {p?.oneOffPrice ? 'After one-off setup payment' : 'Billed every month'}
                    </div>
                    {p?.commitment && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {p.commitment}
                      </div>
                    )}
                  </div>
                )}

                {/* Annual option */}
                {hasAnnual && p?.annualMonthly && (
                  <div
                    className={`billing-option${cycle === 'annual' ? ' active' : ''}`}
                    onClick={() => setCycle('annual')}
                    style={{ cursor: 'pointer' }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        border: cycle === 'annual' ? 'none' : '1.5px solid var(--border)',
                        background: cycle === 'annual' ? 'var(--teal)' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        color: cycle === 'annual' ? '#000' : 'transparent',
                        transition: 'all 0.15s',
                      }}
                    >
                      ✓
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginBottom: '0.3rem' }}>
                      Annual
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 900, color: '#fff', marginBottom: '0.2rem' }}>
                      {fmtJOD(p.annualMonthly)}
                      <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-muted)' }}>
                        /mo
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Billed {fmtJOD(p.annualMonthly * 12)}/year
                    </div>
                    {p.annualSavingsPerMonth && (
                      <span
                        style={{
                          display: 'inline-block',
                          marginTop: '0.5rem',
                          fontSize: '10px',
                          fontWeight: 700,
                          color: 'var(--green)',
                          background: 'rgba(62,207,142,0.1)',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          letterSpacing: '0.04em',
                        }}
                      >
                        Save {fmtJOD(p.annualSavingsPerMonth)}/mo
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* What's Included */}
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '1.5rem',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: 'var(--teal)',
                marginBottom: '1rem',
              }}
            >
              What&apos;s Included
            </div>

            {/* One-off items */}
            {oneOffItems.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.65rem 0',
                  borderBottom: '1px solid #222',
                  gap: '1rem',
                }}
              >
                <span
                  style={{
                    fontSize: '13px',
                    color: '#ddd',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: '4px',
                      height: '4px',
                      borderRadius: '50%',
                      background: 'var(--teal)',
                      flexShrink: 0,
                    }}
                  />
                  {item.label}
                </span>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap' }}>
                  {fmtJOD(item.price)}{' '}
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 400 }}>
                    one-off
                  </span>
                </span>
              </div>
            ))}

            {/* Monthly items */}
            {monthlyItems.map((item, i) => {
              const displayPrice = annualSplit?.[i] ?? item.price
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0',
                    borderBottom: '1px solid #222',
                    gap: '1rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '13px',
                      color: '#ddd',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-block',
                        width: '4px',
                        height: '4px',
                        borderRadius: '50%',
                        background: 'var(--teal)',
                        flexShrink: 0,
                      }}
                    />
                    {item.label}
                  </span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap' }}>
                    {fmtJOD(displayPrice)}{' '}
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 400 }}>
                      /mo
                    </span>
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* RIGHT sidebar */}
        <aside style={{ flex: '0 0 300px', position: 'sticky', top: '1.5rem' }}>
          <div
            style={{
              background: '#0a0a0a',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '1.25rem',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: 'var(--teal)',
                marginBottom: '1rem',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              Order Summary
            </div>

            {/* Cycle label */}
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'var(--teal)',
                marginBottom: '0.75rem',
                paddingBottom: '0.5rem',
                borderBottom: '1px solid var(--border)',
              }}
            >
              {cycleText}
            </div>

            {/* Line items */}
            {oneOffTotal > 0 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                  padding: '0.3rem 0',
                }}
              >
                <span>Setup (one-off)</span>
                <span style={{ color: '#fff', fontWeight: 600 }}>{fmtJOD(oneOffTotal)}</span>
              </div>
            )}
            {monthlyTotal > 0 && bundle.cycles[0] !== 'one-off' && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                  padding: '0.3rem 0',
                }}
              >
                <span>Recurring</span>
                <span style={{ color: '#fff', fontWeight: 600 }}>{fmtJOD(monthlyTotal)}/mo</span>
              </div>
            )}
            {cycle === 'annual' && annualTotal > 0 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                  padding: '0.3rem 0',
                }}
              >
                <span>Billed annually</span>
                <span style={{ color: '#fff', fontWeight: 600 }}>{fmtJOD(annualTotal)}/yr</span>
              </div>
            )}

            {/* Total */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '0.75rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border)',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Total
              </span>
              {oneOffTotal > 0 && monthlyTotal > 0 ? (
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#fff' }}>
                    {fmtJOD(oneOffTotal)}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    + {fmtJOD(monthlyTotal)}/mo
                  </div>
                </div>
              ) : oneOffTotal > 0 ? (
                <span style={{ fontSize: '20px', fontWeight: 900, color: '#fff' }}>
                  {fmtJOD(oneOffTotal)}
                </span>
              ) : (
                <span style={{ fontSize: '20px', fontWeight: 900, color: '#fff' }}>
                  {fmtJOD(monthlyTotal)}
                  <span style={{ fontSize: '13px', fontWeight: 400, color: 'var(--text-muted)' }}>
                    /mo
                  </span>
                </span>
              )}
            </div>

            {/* Savings */}
            {savingsPerMonth > 0 && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '0.5rem',
                  padding: '0.5rem 0.75rem',
                  background: 'rgba(62,207,142,0.08)',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: 'var(--green)',
                }}
              >
                <span>You save</span>
                <span>
                  {fmtJOD(savingsPerMonth)}/mo · {fmtJOD(savingsPerMonth * 12)}/yr
                </span>
              </div>
            )}

            <div style={{ height: '1px', background: 'var(--border)', margin: '1rem 0 0.75rem' }} />

            {/* CTA */}
            <button
              className="btn-teal-solid"
              style={{ width: '100%', padding: '0.75rem', fontSize: '12px' }}
              onClick={() => setShowModal(true)}
            >
              Request a Quote
            </button>

            <p
              style={{
                fontSize: '11px',
                color: 'var(--text-dim)',
                marginTop: '0.6rem',
                textAlign: 'center',
                fontStyle: 'italic',
              }}
            >
              Final pricing confirmed at scoping. Ad spend billed separately.
            </p>
          </div>
        </aside>
      </div>

      {/* Quote Modal */}
      <QuoteModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        summary={{
          bundleId: bundle.id,
          site: siteSlug,
          bundleName: bundle.name,
          billingCycle: cycle,
          totalOneOff: oneOffTotal > 0 ? oneOffTotal : undefined,
          totalMonthly: monthlyTotal > 0 && bundle.cycles[0] !== 'one-off' ? monthlyTotal : undefined,
          items: modalItems,
        }}
      />
    </>
  )
}
