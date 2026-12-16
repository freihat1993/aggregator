'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'

const navItems = [
  { href: '/admin', label: 'Dashboard', icon: '◈' },
  { href: '/admin/quotes', label: 'Quotes', icon: '◎' },
  { href: '/admin/services', label: 'Services', icon: '◇' },
  { href: '/admin/bundles', label: 'Bundles', icon: '◆' },
  { href: '/admin/websites', label: 'Websites', icon: '◐' },
  { href: '/admin/crm', label: 'CRM settings', icon: '⇄' },
  { href: '/admin/email', label: 'Email', icon: '✉' },
  { href: '/admin/account', label: 'Account', icon: '◉' },
]

export default function AdminSidebar({ userName }: { userName: string }) {
  const pathname = usePathname()

  function isActive(href: string) {
    if (href === '/admin') return pathname === '/admin'
    return pathname.startsWith(href)
  }

  return (
    <aside
      style={{
        width: '220px',
        minHeight: '100vh',
        background: '#111',
        borderRight: '1px solid #2a2a2a',
        padding: '1.5rem 0',
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        display: 'flex',
        flexDirection: 'column',
        zIndex: 50,
      }}
    >
      {/* Brand */}
      <div style={{ padding: '0 1.25rem 1.5rem', borderBottom: '1px solid #2a2a2a' }}>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#4EC3C9',
          }}
        >
          HOLDING COMPANY
        </div>
        <div
          style={{
            fontSize: '12px',
            fontWeight: 700,
            color: '#e8e8e8',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginTop: '2px',
          }}
        >
          Admin Panel
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '1rem 0.75rem' }}>
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '0.55rem 0.75rem',
              borderRadius: '6px',
              marginBottom: '2px',
              fontSize: '13px',
              fontWeight: 600,
              letterSpacing: '0.03em',
              textDecoration: 'none',
              color: isActive(item.href) ? '#4EC3C9' : '#8a8a8a',
              background: isActive(item.href) ? 'rgba(78,195,201,0.08)' : 'transparent',
              transition: 'color 0.15s, background 0.15s',
            }}
          >
            <span style={{ fontSize: '14px', opacity: 0.8 }}>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      {/* User + sign out */}
      <div style={{ padding: '1rem 1.25rem', borderTop: '1px solid #2a2a2a' }}>
        <div
          style={{
            fontSize: '11px',
            color: '#5a5a5a',
            marginBottom: '0.5rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {userName}
        </div>
        <button
          onClick={() => signOut({ callbackUrl: '/admin/login' })}
          style={{
            width: '100%',
            padding: '0.45rem 0.75rem',
            background: 'transparent',
            border: '1px solid #2a2a2a',
            borderRadius: '5px',
            color: '#8a8a8a',
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            cursor: 'pointer',
            transition: 'all 0.15s',
            textAlign: 'left',
          }}
          onMouseEnter={(e) => {
            ;(e.currentTarget as HTMLButtonElement).style.borderColor = '#ef4444'
            ;(e.currentTarget as HTMLButtonElement).style.color = '#ef4444'
          }}
          onMouseLeave={(e) => {
            ;(e.currentTarget as HTMLButtonElement).style.borderColor = '#2a2a2a'
            ;(e.currentTarget as HTMLButtonElement).style.color = '#8a8a8a'
          }}
        >
          Sign Out
        </button>
      </div>
    </aside>
  )
}
