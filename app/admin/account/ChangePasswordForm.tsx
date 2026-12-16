'use client'

import { useState } from 'react'

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: '#8a8a8a',
  marginBottom: '0.4rem',
}

export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match')
      return
    }

    setSaving(true)
    try {
      const res = await fetch('/api/admin/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Failed to change password')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess('Password changed')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="current-password" style={labelStyle}>Current Password</label>
        <input
          id="current-password"
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
          autoComplete="current-password"
          className="form-input"
        />
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="new-password" style={labelStyle}>New Password (min 12 characters)</label>
        <input
          id="new-password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          minLength={12}
          autoComplete="new-password"
          className="form-input"
        />
      </div>

      <div style={{ marginBottom: '1.5rem' }}>
        <label htmlFor="confirm-password" style={labelStyle}>Confirm New Password</label>
        <input
          id="confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={12}
          autoComplete="new-password"
          className="form-input"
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
          }}
        >
          {error}
        </div>
      )}
      {success && (
        <div
          style={{
            background: 'rgba(62,207,142,0.1)',
            border: '1px solid rgba(62,207,142,0.3)',
            borderRadius: '6px',
            padding: '0.6rem 0.85rem',
            color: '#3ECF8E',
            fontSize: '13px',
            marginBottom: '1.25rem',
          }}
        >
          {success}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="btn-teal-solid"
        style={{ padding: '0.7rem 1.5rem', fontSize: '13px' }}
      >
        {saving ? 'Saving…' : 'Change Password'}
      </button>
    </form>
  )
}
