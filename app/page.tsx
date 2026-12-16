import Link from 'next/link'
import Header from '@/components/client/Header'
import { db } from '@/lib/db'
import { fmtJOD, siteHref } from '@/lib/utils'
import { findWebsite, isRestricted, offeredBy } from '@/lib/websites'

export const dynamic = 'force-dynamic'

export default async function HomePage({ searchParams }: { searchParams: Promise<{ site?: string | string[] }> }) {
  const site = await findWebsite((await searchParams).site)
  const [bundles, serviceCount] = await Promise.all([
    db.bundle.findMany({
      where: { active: true, ...offeredBy(site) },
      orderBy: [{ featured: 'desc' }, { id: 'asc' }],
      include: { items: { orderBy: { order: 'asc' } }, pricing: true },
    }),
    db.service.count({ where: { active: true, category: { active: true }, ...offeredBy(site) } }),
  ])

  // A website with nothing ticked in a section doesn't show that section
  const showBundles = !isRestricted(site) || bundles.length > 0
  const showBuilder = !isRestricted(site) || serviceCount > 0

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Header />

      {/* Hero strip */}
      <div
        style={{
          background: 'linear-gradient(135deg, #111 0%, #0a0a0a 60%, #0d1f20 100%)',
          borderBottom: '1px solid var(--border)',
          padding: '2rem 2rem 1.75rem',
        }}
      >
        <h2
          style={{
            fontSize: '28px',
            fontWeight: 900,
            color: '#fff',
            letterSpacing: '-0.01em',
            marginBottom: '0.35rem',
          }}
        >
          Survive…{' '}
          <em style={{ color: 'var(--teal)', fontStyle: 'normal' }}>Or Thrive?</em>
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '560px' }}>
          Build a custom service bundle tailored to your business goals. Select from
          ready-made bundles or compose your own across all Holding Company service lines.
        </p>
      </div>

      {/* Main container */}
      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem' }}>

        {showBundles && (<>
        {/* Section header */}
        <div className="sec-header" style={{ marginBottom: '0.75rem' }}>
          Ready-Made Bundles
        </div>

        <p
          style={{
            fontSize: '13px',
            color: 'var(--text-muted)',
            marginBottom: '1.5rem',
            marginLeft: '0.75rem',
          }}
        >
          Curated service combinations across all categories. Select a bundle or build
          your own below.
        </p>

        {/* Bundle grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
            gap: '14px',
            marginBottom: '3rem',
          }}
        >
          {bundles.map((bundle) => {
            const p = bundle.pricing
            const isMonthly = bundle.tag.toLowerCase().includes('monthly')
            let priceSection: React.ReactNode = null

            if (p) {
              if (p.bundlePrice !== null && p.bundlePrice !== undefined) {
                priceSection = (
                  <div>
                    {p.originalPrice ? (
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-dim)',
                          textDecoration: 'line-through',
                          marginBottom: '2px',
                        }}
                      >
                        {fmtJOD(p.originalPrice)}
                        {isMonthly ? '/mo' : ''}
                      </div>
                    ) : null}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <div
                        style={{
                          fontSize: '22px',
                          fontWeight: 700,
                          color: '#fff',
                        }}
                      >
                        {fmtJOD(p.bundlePrice)}
                        {isMonthly ? (
                          <span style={{ fontSize: '13px', fontWeight: 400, color: 'var(--text-muted)' }}>
                            /mo
                          </span>
                        ) : null}
                      </div>
                      {p.savings ? (
                        <span
                          style={{
                            background: 'rgba(62,207,142,0.12)',
                            color: 'var(--green)',
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            letterSpacing: '0.04em',
                          }}
                        >
                          Save {fmtJOD(p.savings)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                )
              } else if (p.oneOffPrice && p.monthlyPrice) {
                priceSection = (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <div style={{ fontSize: '22px', fontWeight: 700, color: '#fff' }}>
                        {fmtJOD(p.oneOffPrice)}
                      </div>
                      {p.savings ? (
                        <span
                          style={{
                            background: 'rgba(62,207,142,0.12)',
                            color: 'var(--green)',
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            letterSpacing: '0.04em',
                          }}
                        >
                          Save {fmtJOD(p.savings)}
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                      + {fmtJOD(p.monthlyPrice)}/mo recurring
                    </div>
                  </div>
                )
              } else if (p.oneOffPrice) {
                priceSection = (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ fontSize: '22px', fontWeight: 700, color: '#fff' }}>
                      {fmtJOD(p.oneOffPrice)}
                    </div>
                  </div>
                )
              }
            }

            return (
              <Link
                key={bundle.id}
                href={siteHref(`/bundle/${bundle.id}`, site?.slug)}
                className={`bundle-card${bundle.featured ? ' featured' : ''}`}
                style={{ padding: '1.4rem' }}
              >
                <div style={{ fontSize: '22px', marginBottom: '0.6rem' }}>{bundle.icon}</div>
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
                <h3
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#fff',
                    marginBottom: '0.3rem',
                    letterSpacing: '0.02em',
                  }}
                >
                  {bundle.name}
                </h3>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                    marginBottom: '1rem',
                    lineHeight: 1.5,
                  }}
                >
                  {bundle.tagline}
                </p>

                {/* Items list */}
                <ul
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    marginBottom: '1rem',
                    flex: 1,
                  }}
                >
                  {bundle.items.map((item) => (
                    <li
                      key={item.id}
                      style={{
                        fontSize: '11.5px',
                        color: '#999',
                        padding: '0.2rem 0',
                        display: 'flex',
                        gap: '6px',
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
                      {item.label}
                    </li>
                  ))}
                </ul>

                {/* Pricing */}
                <div
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: '0.85rem',
                    marginTop: 'auto',
                  }}
                >
                  {priceSection}
                </div>

                {/* Select button */}
                <button
                  className="btn-teal-outline"
                  style={{
                    marginTop: '1rem',
                    width: '100%',
                    padding: '0.6rem',
                    fontSize: '12px',
                  }}
                >
                  Select Bundle →
                </button>
              </Link>
            )
          })}
        </div>
        </>)}

        {/* Customize Your Own Package CTA */}
        {showBuilder && (
        <div
          style={{
            margin: '1rem 0 3rem',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #0f1f20 0%, #0a0a0a 100%)',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* Top gradient bar */}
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
          <div
            style={{
              padding: '2.5rem 2rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: '0.75rem',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--teal)',
              }}
            >
              Not sure which bundle fits?
            </div>
            <h3
              style={{
                fontSize: '26px',
                fontWeight: 900,
                color: '#fff',
                letterSpacing: '-0.01em',
              }}
            >
              Customize Your Own Package
            </h3>
            <p
              style={{
                fontSize: '13px',
                color: 'var(--text-muted)',
                maxWidth: '480px',
                lineHeight: 1.7,
              }}
            >
              Pick and choose individual services across all categories, select your tier
              and pricing model, and we&apos;ll build a tailored quote for you.
            </p>
            <Link href={siteHref('/build', site?.slug)} className="customize-cta-btn" style={{ marginTop: '0.75rem' }}>
              <span>Build My Bundle</span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
          </div>
        </div>
        )}

      </div>
    </div>
  )
}
