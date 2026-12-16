// Server component — no 'use client' needed

export default function Header() {
  return (
    <header
      style={{
        background: '#000',
        borderBottom: '1px solid var(--border)',
        padding: '0 2rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'stretch',
        flexWrap: 'wrap',
        gap: 0,
      }}
    >
      {/* Logo / Left side */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          padding: '1.1rem 0',
        }}
      >
        {/* 3×3 square grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 10px)',
            gridTemplateRows: 'repeat(3, 10px)',
            gap: '3px',
          }}
        >
          {/* Row 1: teal, dark, teal */}
          <div style={{ borderRadius: '2px', background: 'var(--teal)' }} />
          <div style={{ borderRadius: '2px', background: '#333' }} />
          <div style={{ borderRadius: '2px', background: 'var(--teal)' }} />
          {/* Row 2: dark, teal, dark */}
          <div style={{ borderRadius: '2px', background: '#333' }} />
          <div style={{ borderRadius: '2px', background: 'var(--teal)' }} />
          <div style={{ borderRadius: '2px', background: '#333' }} />
          {/* Row 3: teal, dark, teal */}
          <div style={{ borderRadius: '2px', background: 'var(--teal)' }} />
          <div style={{ borderRadius: '2px', background: '#333' }} />
          <div style={{ borderRadius: '2px', background: 'var(--teal)' }} />
        </div>

        {/* Text */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 900,
              color: '#fff',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              lineHeight: 1,
            }}
          >
            HOLDING{' '}
            <span style={{ color: 'var(--teal)' }}>COMPANY</span>
          </div>
          <div
            style={{
              fontSize: '8px',
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
              marginTop: '3px',
            }}
          >
            Services and pricing
          </div>
        </div>
      </div>

      {/* Right side */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1.5rem',
          padding: '1.1rem 0',
        }}
      >
        <div
          style={{
            fontSize: '11px',
            color: 'var(--text-muted)',
            letterSpacing: '0.04em',
            textAlign: 'right',
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: 'var(--teal)' }}>Bundle Builder</strong>
          <br />
          Packages &amp; Pricing · Valid from April 2026 · JOD
        </div>
      </div>
    </header>
  )
}
