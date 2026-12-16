'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'proposal_sent', label: 'Proposal Sent' },
  { value: 'closed', label: 'Closed' },
]

export default function QuoteStatusUpdater({
  quoteId,
  currentStatus,
}: {
  quoteId: string
  currentStatus: string
}) {
  const router = useRouter()
  const [status, setStatus] = useState(currentStatus)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  async function handleSave() {
    setSaving(true)
    setError('')
    setSaved(false)

    try {
      const res = await fetch(`/api/quotes/${quoteId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })

      if (!res.ok) throw new Error('Failed to update')
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      // Re-render the server parts of the page so the header badge shows the new status
      router.refresh()
    } catch {
      setError('Failed to save status')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div
        style={{
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: '#8a8a8a',
          marginBottom: '0.5rem',
        }}
      >
        Status
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="form-input"
          style={{ width: 'auto', minWidth: '160px' }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          onClick={handleSave}
          disabled={saving || status === currentStatus}
          className="btn-teal-solid"
          style={{ padding: '0.6rem 1.25rem', fontSize: '12px' }}
        >
          {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
        </button>
      </div>
      {error && (
        <p style={{ color: '#f87171', fontSize: '12px', marginTop: '0.4rem' }}>{error}</p>
      )}
    </div>
  )
}
