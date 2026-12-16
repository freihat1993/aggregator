'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Category = { id: string; name: string }

export default function ServiceForm({ categories }: { categories: Category[] }) {
  const router = useRouter()
  const [form, setForm] = useState({
    categoryId: categories[0]?.id ?? '',
    name: '',
    description: '',
    pricingType: 'monthly',
    serviceType: 'individual',
    active: true,
    order: 0,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function set(key: string, value: unknown) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Failed to create service')
      }

      router.push('/admin/services')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Category */}
        <div>
          <label style={labelStyle}>Category</label>
          <select
            value={form.categoryId}
            onChange={(e) => set('categoryId', e.target.value)}
            required
            className="form-input"
            style={{ width: '100%', maxWidth: '400px' }}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Name */}
        <div>
          <label style={labelStyle}>Name</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            required
            className="form-input"
            style={{ maxWidth: '400px' }}
            placeholder="e.g. Social Media Marketing"
          />
        </div>

        {/* Description */}
        <div>
          <label style={labelStyle}>Description</label>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            required
            className="form-input"
            rows={3}
            placeholder="Service description…"
            style={{ resize: 'vertical', fontFamily: 'inherit' }}
          />
        </div>

        {/* Pricing Type + Service Type side by side */}
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div>
            <label style={labelStyle}>Pricing Type</label>
            <select
              value={form.pricingType}
              onChange={(e) => set('pricingType', e.target.value)}
              className="form-input"
              style={{ width: '200px' }}
            >
              <option value="monthly">Monthly</option>
              <option value="one-off">One-Off</option>
              <option value="both">Both</option>
              <option value="hourly">Hourly</option>
            </select>
          </div>

          <div>
            <label style={labelStyle}>Service Type</label>
            <select
              value={form.serviceType}
              onChange={(e) => set('serviceType', e.target.value)}
              className="form-input"
              style={{ width: '200px' }}
            >
              <option value="individual">Individual</option>
              <option value="combined">Combined</option>
            </select>
          </div>

          <div>
            <label style={labelStyle}>Order</label>
            <input
              type="number"
              value={form.order}
              onChange={(e) => set('order', parseInt(e.target.value) || 0)}
              className="form-input"
              style={{ width: '100px' }}
              min={0}
            />
          </div>
        </div>

        {/* Active toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => set('active', e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#4EC3C9', cursor: 'pointer' }}
            />
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: form.active ? '#3ECF8E' : '#8a8a8a',
              }}
            >
              Active
            </span>
          </label>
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
            }}
          >
            {error}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.5rem' }}>
          <button
            type="submit"
            disabled={saving}
            className="btn-teal-solid"
            style={{ padding: '0.65rem 1.5rem', fontSize: '13px' }}
          >
            {saving ? 'Creating…' : 'Create Service'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/services')}
            className="btn-teal-outline"
            style={{ padding: '0.65rem 1.25rem', fontSize: '13px' }}
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: '#8a8a8a',
  marginBottom: '0.4rem',
}
