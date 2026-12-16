'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { LOGIN_RATE_LIMITED } from '@/lib/auth-errors'

export default function AdminLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const result = await signIn('credentials', {
      email,
      password,
      callbackUrl: '/admin',
      redirect: false,
    })

    setLoading(false)

    if (result?.error === LOGIN_RATE_LIMITED) {
      setError('Too many failed attempts. Please wait 15 minutes and try again.')
    } else if (result?.error) {
      setError('Invalid credentials')
    } else if (result?.url) {
      // Full page load, not router.push: the admin layout was rendered for the
      // signed-out login page and the App Router keeps layouts across client
      // navigations, so a soft navigation left the sidebar missing until reload.
      // Return to the page the middleware sent us from — admin paths only.
      const next = new URLSearchParams(window.location.search).get('callbackUrl')
      window.location.assign(next?.startsWith('/admin') ? next : '/admin')
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0D0D0D',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
      }}
    >
      <div
        style={{
          background: '#1a1a1a',
          border: '1px solid #2a2a2a',
          borderRadius: '12px',
          padding: '2.5rem',
          width: '100%',
          maxWidth: '400px',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#4EC3C9',
              marginBottom: '0.5rem',
            }}
          >
            HOLDING COMPANY
          </div>
          <div
            style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#e8e8e8',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
            }}
          >
            Admin Panel
          </div>
          <div
            style={{
              width: '40px',
              height: '2px',
              background: '#4EC3C9',
              margin: '1rem auto 0',
              borderRadius: '2px',
            }}
          />
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="login-email"
              style={{
                display: 'block',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#8a8a8a',
                marginBottom: '0.4rem',
              }}
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="form-input"
              placeholder="admin@holding-company.example"
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label
              htmlFor="login-password"
              style={{
                display: 'block',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#8a8a8a',
                marginBottom: '0.4rem',
              }}
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="form-input"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div
              style={{
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '6px',
                padding: '0.6rem 0.85rem',
                color: '#f87171',
                fontSize: '13px',
                marginBottom: '1.25rem',
                textAlign: 'center',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-teal-solid"
            style={{ width: '100%', padding: '0.75rem', fontSize: '13px' }}
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
