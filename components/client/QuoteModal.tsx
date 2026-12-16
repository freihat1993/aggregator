'use client'

import { useState, useEffect } from 'react'
import { fmtJOD } from '@/lib/utils'
import { cycleLabel, type BillingCycle, type PricingModel } from '@/lib/pricing'

interface QuoteModalProps {
  isOpen: boolean
  onClose: () => void
  summary: {
    // Sent to the API — identifiers only; the server looks up every price
    bundleId?: string
    billingCycle?: BillingCycle
    customItems?: Array<{ tierId: string; model: PricingModel }>
    site?: string
    // Display only
    totalOneOff?: number
    totalMonthly?: number
    bundleName: string
    items: Array<{ label: string; price: number; type: string }>
  }
}

export default function QuoteModal({ isOpen, onClose, summary }: QuoteModalProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [website, setWebsite] = useState('') // honeypot — real users never see it
  const [errorMessage, setErrorMessage] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setName('')
      setEmail('')
      setCompany('')
      setPhone('')
      setNotes('')
      setWebsite('')
      setErrorMessage('')
      setStatus('idle')
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) return

    setStatus('loading')
    setErrorMessage('')
    try {
      const body = {
        clientName: name.trim(),
        clientEmail: email.trim(),
        clientCompany: company.trim() || undefined,
        phone: phone.trim() || undefined,
        notes: notes.trim() || undefined,
        bundleId: summary.bundleId,
        customItems: summary.customItems,
        billingCycle: summary.billingCycle,
        site: summary.site,
        website,
      }

      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(res.status === 429 || res.status === 400 ? data.error : '')
      }
      setStatus('success')
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '')
      setStatus('error')
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          background: '#111',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '500px',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 8px 50px rgba(0,0,0,0.8)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: '1.5rem' }}>
          {status === 'success' ? (
            /* Success state */
            <div style={{ textAlign: 'center', padding: '2rem 0' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'rgba(62,207,142,0.15)',
                  border: '2px solid var(--green)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem',
                  fontSize: '24px',
                }}
              >
                ✓
              </div>
              <div
                style={{
                  fontSize: '18px',
                  fontWeight: 700,
                  color: 'var(--green)',
                  marginBottom: '0.5rem',
                }}
              >
                Quote Sent!
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                We&apos;ll be in touch within 24 hours.
              </p>
              <button
                className="btn-teal-solid"
                style={{ padding: '0.6rem 2rem', fontSize: '12px' }}
                onClick={onClose}
              >
                Close
              </button>
            </div>
          ) : (
            <>
              {/* Title */}
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  marginBottom: '1rem',
                  color: '#fff',
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                Request a Quote
              </div>

              {/* Summary box */}
              <div
                style={{
                  fontSize: '12px',
                  color: '#aaa',
                  background: '#0a0a0a',
                  border: '1px solid var(--border)',
                  padding: '0.85rem',
                  borderRadius: '6px',
                  maxHeight: '180px',
                  overflowY: 'auto',
                  lineHeight: 1.8,
                  marginBottom: '1rem',
                }}
              >
                <div style={{ fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>
                  {summary.bundleName}
                </div>
                {summary.billingCycle && (
                  <div style={{ marginBottom: '0.35rem', color: 'var(--teal)', fontSize: '11px' }}>
                    Billing: {cycleLabel(summary.billingCycle)}
                  </div>
                )}
                {summary.items.map((item, i) => (
                  <div key={i}>
                    • {item.label} —{' '}
                    {item.price > 0
                      ? fmtJOD(item.price) + (item.type === 'monthly' ? '/mo' : ' one-off')
                      : 'Quoted at scoping'}
                  </div>
                ))}
                {summary.totalOneOff !== undefined && summary.totalOneOff > 0 && (
                  <div style={{ marginTop: '0.5rem', fontWeight: 700, color: '#fff' }}>
                    Setup (one-off): {fmtJOD(summary.totalOneOff)}
                  </div>
                )}
                {summary.totalMonthly !== undefined && summary.totalMonthly > 0 && (
                  <div style={{ fontWeight: 700, color: '#fff' }}>
                    Recurring: {fmtJOD(summary.totalMonthly)}/mo
                  </div>
                )}
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '0.85rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: '0.35rem',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Full Name *
                  </label>
                  <input
                    className="form-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    maxLength={120}
                    placeholder="Your full name"
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: '0.35rem',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Email Address *
                  </label>
                  <input
                    className="form-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    maxLength={254}
                    placeholder="you@company.com"
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: '0.35rem',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Company
                  </label>
                  <input
                    className="form-input"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    maxLength={160}
                    placeholder="Company name (optional)"
                  />
                </div>

                <div style={{ marginBottom: '0.85rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: '0.35rem',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Phone
                  </label>
                  <input
                    className="form-input"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    maxLength={40}
                    placeholder="+962 7x xxx xxxx (optional)"
                  />
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: '0.35rem',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Notes
                  </label>
                  <textarea
                    className="form-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={5000}
                    rows={3}
                    placeholder="Any additional context or questions (optional)"
                    style={{ resize: 'vertical' }}
                  />
                </div>

                {/* Honeypot: off-screen and skipped by keyboard/screen readers; bots fill it in */}
                <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
                  <label>
                    Website
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </label>
                </div>

                {status === 'error' && (
                  <p style={{ fontSize: '12px', color: '#e53935', marginBottom: '0.75rem' }}>
                    {errorMessage || 'Something went wrong. Please try again.'}
                  </p>
                )}

                {/* Action row */}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      flex: 1,
                      padding: '0.6rem',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: '1px solid var(--border)',
                      background: 'transparent',
                      color: 'var(--text-muted)',
                      letterSpacing: '0.05em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-teal-solid"
                    disabled={status === 'loading'}
                    style={{ flex: 1, padding: '0.6rem', fontSize: '12px' }}
                  >
                    {status === 'loading' ? 'Sending…' : 'Send Request →'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
