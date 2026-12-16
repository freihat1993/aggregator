'use client'

import { useState } from 'react'
import Link from 'next/link'
import { fmtJOD, siteHref } from '@/lib/utils'
import { cartTotals, modelsForService, quoteLine, type LineType, type PricingModel } from '@/lib/pricing'
import QuoteModal from './QuoteModal'

// ── Types ────────────────────────────────────────────────────────

interface TierPricing {
  id: string
  tierId: string
  model: string
  price: number
}

interface TierFeature {
  id: string
  tierId: string
  text: string
  order: number
}

interface Tier {
  id: string
  serviceId: string
  label: string
  featured: boolean
  order: number
  combinedValue: number | null
  saves: number | null
  commitment: string | null
  pricing: TierPricing[]
  features: TierFeature[]
}

interface Service {
  id: string
  categoryId: string
  name: string
  description: string
  pricingType: string
  serviceType: string
  active: boolean
  order: number
  tiers: Tier[]
}

interface Category {
  id: string
  name: string
  slug: string
  order: number
  active: boolean
  services: Service[]
}

interface CartItem {
  id: string
  tierId: string
  model: PricingModel
  name: string
  tier: string
  pricingLabel: string
  pricingType: LineType
  price: number
  priceDisplay: string
}

// ── Helpers ──────────────────────────────────────────────────────

function getTierPrice(tier: Tier, model: string): number | null {
  const p = tier.pricing.find((p) => p.model === model)
  return p ? p.price : null
}

// Name, type and price come from lib/pricing — the same function the quote API
// uses to rebuild the line on the server, so what the client sees is what's stored.
function toCartItem(
  svc: Service,
  tier: Tier,
  model: string,
  display: { id: string; pricingLabel: string; priceDisplay: string }
): CartItem {
  const line = quoteLine(svc, tier, model)
  if (!line) throw new Error(`${svc.name} does not offer the ${model} model`)
  return {
    ...display,
    tierId: line.tierId,
    model: line.model,
    name: line.label,
    tier: line.tierLabel,
    pricingType: line.type,
    price: line.price,
  }
}

// ── Main Component ───────────────────────────────────────────────

interface ServiceBuilderProps {
  categories: Category[]
  siteSlug?: string
}

export default function ServiceBuilder({ categories, siteSlug }: ServiceBuilderProps) {
  const [activeCategory, setActiveCategory] = useState<string>(categories[0]?.id ?? '')
  const [cart, setCart] = useState<CartItem[]>([])
  const [webModel, setWebModel] = useState<Record<string, string>>({})
  const [showModal, setShowModal] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // ── Cart helpers ─────────────────────────────────────────────

  const isAdded = (id: string) => cart.some((i) => i.id === id)

  const toggleItem = (item: CartItem) => {
    if (isAdded(item.id)) {
      setCart((prev) => prev.filter((i) => i.id !== item.id))
    } else {
      setCart((prev) => [...prev, item])
    }
  }

  const removeItem = (id: string) => setCart((prev) => prev.filter((i) => i.id !== id))

  // ── Totals ───────────────────────────────────────────────────

  const hourlyItems = cart.filter((i) => i.pricingType === 'hourly')
  const { oneOffTotal, monthlyTotal } = cartTotals(cart.map((i) => ({ type: i.pricingType, price: i.price })))

  // ── Render tier cards ────────────────────────────────────────

  const renderTierCards = (svc: Service) => {
    const model = modelsForService(svc.pricingType)[0]
    const pricingLabel = svc.pricingType === 'monthly' ? 'Monthly' : 'One-Off'

    return (
      <div
        style={{
          display: 'grid',
          // 3 across on desktop; wraps to 2/1 on phones instead of clipping prices
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
          gap: '10px',
          marginBottom: '0.5rem',
        }}
      >
        {svc.tiers.map((tier) => {
          const price = getTierPrice(tier, model)
          const priceDisplay =
            price !== null
              ? fmtJOD(price) + (svc.pricingType === 'monthly' ? '/mo' : '')
              : '—'
          const itemId = tier.id
          const added = isAdded(itemId)
          const item = toCartItem(svc, tier, model, { id: itemId, pricingLabel, priceDisplay })

          return (
            <div
              key={tier.id}
              className={`tier-card${tier.featured ? ' featured' : ''}${added ? ' selected' : ''}`}
              style={{ padding: '1.1rem' }}
            >
              {tier.featured && (
                <div
                  style={{
                    display: 'inline-block',
                    fontSize: '9px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '3px',
                    background: 'var(--teal)',
                    color: '#000',
                    marginBottom: '0.6rem',
                    alignSelf: 'flex-start',
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  Most Popular
                </div>
              )}
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  color: 'var(--teal)',
                  marginBottom: '0.25rem',
                }}
              >
                {tier.label}
              </div>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: 700,
                  color: '#fff',
                  marginBottom: '0.4rem',
                }}
              >
                {price !== null ? fmtJOD(price) : '—'}
                {svc.pricingType === 'monthly' && price !== null && (
                  <span style={{ fontSize: '12px', fontWeight: 400, color: 'var(--text-muted)' }}>
                    /mo
                  </span>
                )}
              </div>
              {tier.combinedValue !== null && (
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--green)',
                    fontWeight: 700,
                    marginTop: '0.4rem',
                  }}
                >
                  Combined value {fmtJOD(tier.combinedValue)}/mo
                </div>
              )}
              {tier.saves !== null && (
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--green)',
                    fontWeight: 700,
                    marginTop: '0.2rem',
                  }}
                >
                  Saves {fmtJOD(tier.saves)} vs individual
                </div>
              )}
              <div style={{ height: '1px', background: 'var(--border)', margin: '0.6rem 0' }} />
              {tier.features.map((f) => (
                <div
                  key={f.id}
                  style={{
                    fontSize: '11px',
                    color: '#888',
                    lineHeight: 1.6,
                    padding: '0.08rem 0',
                    display: 'flex',
                    gap: '5px',
                    alignItems: 'flex-start',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      width: '4px',
                      height: '4px',
                      borderRadius: '50%',
                      background: 'var(--teal)',
                      marginTop: '6px',
                      flexShrink: 0,
                    }}
                  />
                  {f.text}
                </div>
              ))}
              <div style={{ marginTop: 'auto', paddingTop: '0.75rem' }}>
                <button
                  className={`tier-add-btn${added ? ' added' : ''}`}
                  onClick={() => toggleItem(item)}
                >
                  {added ? '✓ Added' : '+ Add'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  // ── Render website service (pricingType='both') ──────────────

  const renderWebsiteService = (svc: Service) => {
    const currentModel = webModel[svc.id] ?? 'one-off'
    const modelLabels: Record<string, string> = {
      'one-off': 'One-Off',
      'managed-monthly': 'Managed Monthly',
      'managed-annual': 'Managed Annual',
    }
    const period = currentModel === 'one-off' ? '' : '/mo'

    return (
      <div>
        {/* Model toggle */}
        <div style={{ display: 'flex', gap: '6px', marginBottom: '0.85rem', flexWrap: 'wrap' }}>
          {Object.entries(modelLabels).map(([k, v]) => (
            <button
              key={k}
              className={`pricing-model-btn${currentModel === k ? ' active' : ''}`}
              onClick={() => setWebModel((prev) => ({ ...prev, [svc.id]: k }))}
            >
              {v}
            </button>
          ))}
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '12.5px',
              background: 'var(--bg-card)',
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1px solid var(--border)',
            }}
          >
            <thead>
              <tr>
                {['Tier', 'Description', 'Price', 'Add'].map((h, i) => (
                  <th
                    key={h}
                    style={{
                      background: '#111',
                      color: 'var(--teal)',
                      fontWeight: 700,
                      padding: '8px 10px',
                      textAlign: i >= 2 ? (i === 3 ? 'center' : 'right') : 'left',
                      fontSize: '11px',
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {svc.tiers.map((tier) => {
                const price = getTierPrice(tier, currentModel)
                const priceDisplay = price !== null ? fmtJOD(price) + period : '—'
                const itemId = `${tier.id}-${currentModel}`
                const added = isAdded(itemId)
                const desc = tier.features[0]?.text ?? ''
                const item = toCartItem(svc, tier, currentModel, {
                  id: itemId,
                  pricingLabel: modelLabels[currentModel],
                  priceDisplay,
                })

                return (
                  <tr
                    key={tier.id}
                    style={{ cursor: 'default' }}
                    onMouseEnter={(e) => {
                      ;(e.currentTarget as HTMLTableRowElement).style.background = 'var(--bg-card-hover)'
                    }}
                    onMouseLeave={(e) => {
                      ;(e.currentTarget as HTMLTableRowElement).style.background = ''
                    }}
                  >
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        fontWeight: 700,
                        color: '#fff',
                        verticalAlign: 'middle',
                      }}
                    >
                      {tier.label}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        color: 'var(--text-muted)',
                        fontSize: '11.5px',
                        verticalAlign: 'middle',
                      }}
                    >
                      {desc}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        fontWeight: 700,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        color: 'var(--teal)',
                        verticalAlign: 'middle',
                      }}
                    >
                      {priceDisplay}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        textAlign: 'center',
                        verticalAlign: 'middle',
                      }}
                    >
                      <button
                        className={added ? 'addon-btn added' : 'addon-btn'}
                        onClick={() => toggleItem(item)}
                      >
                        {added ? '✓ Added' : '+ Add'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <p
          style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            padding: '0.6rem 0.9rem',
            background: '#111',
            borderRadius: '0 6px 6px 0',
            borderLeft: '3px solid #333',
            fontStyle: 'italic',
            margin: '0.5rem 0',
          }}
        >
          All websites are bilingual. Managed License: Holding Company retains ownership.
        </p>
      </div>
    )
  }

  // ── Render consulting/hourly service ─────────────────────────

  const renderConsultingService = (svc: Service) => {
    return (
      <div>
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '12.5px',
              background: 'var(--bg-card)',
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1px solid var(--border)',
            }}
          >
            <thead>
              <tr>
                {['Type', 'Per Hour', 'Half Day', 'Full Day', 'Add'].map((h, i) => (
                  <th
                    key={h}
                    style={{
                      background: '#111',
                      color: 'var(--teal)',
                      fontWeight: 700,
                      padding: '8px 10px',
                      fontSize: '11px',
                      textAlign: i === 0 ? 'left' : i === 4 ? 'center' : 'right',
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {svc.tiers.map((tier) => {
                const hourlyPrice = getTierPrice(tier, 'hourly') ?? 0
                // Read half/full day from features (features[0] = half day, features[1] = full day)
                const halfDayText = tier.features[0]?.text ?? `${fmtJOD(hourlyPrice * 3.8)}`
                const fullDayText = tier.features[1]?.text ?? `${fmtJOD(hourlyPrice * 7.2)}`
                const added = isAdded(tier.id)
                const item = toCartItem(svc, tier, 'hourly', {
                  id: tier.id,
                  pricingLabel: `${fmtJOD(hourlyPrice)}/hr`,
                  priceDisplay: `${fmtJOD(hourlyPrice)}/hr`,
                })

                return (
                  <tr
                    key={tier.id}
                    onMouseEnter={(e) => {
                      ;(e.currentTarget as HTMLTableRowElement).style.background = 'var(--bg-card-hover)'
                    }}
                    onMouseLeave={(e) => {
                      ;(e.currentTarget as HTMLTableRowElement).style.background = ''
                    }}
                  >
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        fontWeight: 600,
                        color: 'var(--text)',
                        verticalAlign: 'middle',
                      }}
                    >
                      {tier.label}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        fontWeight: 700,
                        textAlign: 'right',
                        color: '#fff',
                        verticalAlign: 'middle',
                      }}
                    >
                      {fmtJOD(hourlyPrice)}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        fontWeight: 700,
                        textAlign: 'right',
                        color: '#fff',
                        verticalAlign: 'middle',
                      }}
                    >
                      {halfDayText}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        fontWeight: 700,
                        textAlign: 'right',
                        color: '#fff',
                        verticalAlign: 'middle',
                      }}
                    >
                      {fullDayText}
                    </td>
                    <td
                      style={{
                        padding: '9px 10px',
                        borderBottom: '1px solid #222',
                        textAlign: 'center',
                        verticalAlign: 'middle',
                      }}
                    >
                      <button
                        className={added ? 'addon-btn added' : 'addon-btn'}
                        onClick={() => toggleItem(item)}
                      >
                        {added ? '✓ Added' : '+ Add'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p
          style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            padding: '0.6rem 0.9rem',
            background: '#111',
            borderRadius: '0 6px 6px 0',
            borderLeft: '3px solid #333',
            fontStyle: 'italic',
            margin: '0.5rem 0',
          }}
        >
          Consulting rate added at hourly rate. Total hours confirmed at scoping.
        </p>
      </div>
    )
  }

  // ── Cart sidebar ─────────────────────────────────────────────

  const cartSidebar = (
    <div
      style={{
        background: '#0a0a0a',
        border: '1px solid var(--border)',
        borderRadius: '12px',
        padding: '1.25rem',
      }}
    >
      {/* Title */}
      <div
        style={{
          fontSize: '11px',
          fontWeight: 700,
          color: 'var(--teal)',
          marginBottom: '1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        My Bundle
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            background: 'var(--teal)',
            color: '#000',
            borderRadius: '10px',
            padding: '2px 8px',
          }}
        >
          {cart.length}
        </span>
      </div>

      {/* Empty state */}
      {cart.length === 0 ? (
        <p
          style={{
            fontSize: '12px',
            color: 'var(--text-dim)',
            fontStyle: 'italic',
            textAlign: 'center',
            padding: '1.5rem 0',
            lineHeight: 1.7,
          }}
        >
          No services added yet.
          <br />
          Browse categories and add services to build your bundle.
        </p>
      ) : (
        <>
          {/* Item list */}
          {cart.map((item) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '0.5rem 0',
                borderBottom: '1px solid #222',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#ddd', lineHeight: 1.4 }}>
                  {item.name}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '1px' }}>
                  {item.tier} · {item.pricingLabel}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--teal)', whiteSpace: 'nowrap' }}>
                  {item.priceDisplay}
                </div>
                <button
                  onClick={() => removeItem(item.id)}
                  style={{
                    fontSize: '16px',
                    color: 'var(--text-dim)',
                    cursor: 'pointer',
                    lineHeight: 1,
                    padding: '0 2px',
                    background: 'none',
                    border: 'none',
                    transition: 'color 0.15s',
                    flexShrink: 0,
                  }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.color = '#e53935')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.color = 'var(--text-dim)')}
                >
                  ×
                </button>
              </div>
            </div>
          ))}

          {/* Totals */}
          <div style={{ height: '1px', background: 'var(--border)', margin: '0.85rem 0' }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {oneOffTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-muted)' }}>One-off total</span>
                <span style={{ fontWeight: 700, color: '#fff' }}>{fmtJOD(oneOffTotal)}</span>
              </div>
            )}
            {monthlyTotal > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Monthly recurring</span>
                <span style={{ fontWeight: 700, color: '#fff' }}>{fmtJOD(monthlyTotal)}/mo</span>
              </div>
            )}
            {hourlyItems.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Consulting</span>
                <span style={{ fontWeight: 700, color: '#fff' }}>Quoted at scoping</span>
              </div>
            )}
            {(oneOffTotal > 0 || monthlyTotal > 0) && (
              <>
                <div style={{ height: '1px', background: 'var(--border)', margin: '0.2rem 0' }} />
                {oneOffTotal > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase',
                      }}
                    >
                      One-off
                    </span>
                    <span style={{ fontSize: '18px', fontWeight: 700, color: '#fff' }}>
                      {fmtJOD(oneOffTotal)}
                    </span>
                  </div>
                )}
                {monthlyTotal > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase',
                      }}
                    >
                      Recurring
                    </span>
                    <span style={{ fontSize: '18px', fontWeight: 700, color: '#fff' }}>
                      {fmtJOD(monthlyTotal)}
                      <span style={{ fontSize: '12px', fontWeight: 400, color: '#888' }}>/mo</span>
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      <button
        className="btn-teal-solid"
        disabled={cart.length === 0}
        style={{ width: '100%', padding: '0.75rem', fontSize: '12px', marginTop: '1rem' }}
        onClick={() => cart.length > 0 && setShowModal(true)}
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
  )

  // ── Active category ──────────────────────────────────────────

  const activeCat = categories.find((c) => c.id === activeCategory)

  // ── Modal summary ────────────────────────────────────────────

  const modalSummary = {
    bundleName: 'Custom Bundle',
    site: siteSlug,
    // Only tier ids + models are submitted; the server prices them itself
    customItems: cart.map((item) => ({ tierId: item.tierId, model: item.model })),
    totalOneOff: oneOffTotal > 0 ? oneOffTotal : undefined,
    totalMonthly: monthlyTotal > 0 ? monthlyTotal : undefined,
    items: cart.map((item) => ({ label: item.name, price: item.price, type: item.pricingType })),
  }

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
          Build My Bundle
        </div>
      </div>

      {/* Two-column layout */}
      <div
        style={{
          display: 'flex',
          gap: '1.5rem',
          alignItems: 'flex-start',
        }}
      >
        {/* LEFT: Service Browser */}
        <div style={{ flex: '1 1 65%', minWidth: 0 }}>
          {/* Category tabs */}
          <nav style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            {categories.map((cat) => (
              <button
                key={cat.id}
                className={`cat-tab${cat.id === activeCategory ? ' active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </nav>

          {/* Active category panel */}
          {activeCat && (
            <div>
              {activeCat.services.map((svc) => (
                <div key={svc.id} style={{ marginBottom: '2rem' }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#fff',
                      marginBottom: '0.3rem',
                      letterSpacing: '0.03em',
                    }}
                  >
                    {svc.name}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--text-muted)',
                      marginBottom: '0.85rem',
                    }}
                  >
                    {svc.description}
                  </div>

                  {svc.pricingType === 'both'
                    ? renderWebsiteService(svc)
                    : svc.pricingType === 'hourly'
                    ? renderConsultingService(svc)
                    : renderTierCards(svc)}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Sidebar (hidden on mobile, managed by drawer) */}
        <aside
          id="bundleSidebar"
          className={drawerOpen ? 'open' : ''}
          style={{
            flex: '0 0 300px',
            position: 'sticky',
            top: '1.5rem',
          }}
        >
          {cartSidebar}
        </aside>
      </div>

      {/* Mobile drawer trigger */}
      <div
        style={{
          display: 'none', // shown via CSS at ≤900px
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'var(--teal)',
          color: '#000',
          padding: '0.9rem 1.5rem',
          fontWeight: 700,
          fontSize: '12px',
          zIndex: 200,
          cursor: 'pointer',
          justifyContent: 'space-between',
          alignItems: 'center',
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
        }}
        className="drawer-trigger-bar"
        onClick={() => setDrawerOpen((prev) => !prev)}
      >
        <span>
          My Bundle ({cart.length} item{cart.length !== 1 ? 's' : ''})
        </span>
        <span>{drawerOpen ? '▼' : '▲'}</span>
      </div>

      {/* Quote Modal */}
      <QuoteModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        summary={modalSummary}
      />
    </>
  )
}
