'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type TierPricing = { id?: string; model: string; price: number }
type TierFeature = { id?: string; text: string; order: number }
type Tier = {
  id?: string
  label: string
  featured: boolean
  order: number
  combinedValue?: number | null
  saves?: number | null
  commitment?: string | null
  pricing: TierPricing[]
  features: TierFeature[]
  _expanded?: boolean
}

type Category = { id: string; name: string }

type Service = {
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

const PRICING_MODELS = ['monthly', 'one-off', 'managed-monthly', 'managed-annual', 'hourly']

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: '#8a8a8a',
  marginBottom: '0.4rem',
}

export default function ServiceEditor({
  service,
  categories,
}: {
  service: Service
  categories: Category[]
}) {
  const router = useRouter()
  const [form, setForm] = useState({
    categoryId: service.categoryId,
    name: service.name,
    description: service.description,
    pricingType: service.pricingType,
    serviceType: service.serviceType,
    active: service.active,
    order: service.order,
  })
  const [tiers, setTiers] = useState<Tier[]>(
    service.tiers.map((t) => ({ ...t, _expanded: false }))
  )
  const [saving, setSaving] = useState(false)
  const [savingTierId, setSavingTierId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function setField(key: string, value: unknown) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  // --- Service base save ---
  async function saveService() {
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const res = await fetch(`/api/services/${service.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) throw new Error('Failed to save service')
      setSuccess('Service saved')
      setTimeout(() => setSuccess(''), 2500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error')
    } finally {
      setSaving(false)
    }
  }

  // --- Tier operations ---
  function toggleTierExpand(index: number) {
    setTiers((prev) =>
      prev.map((t, i) => (i === index ? { ...t, _expanded: !t._expanded } : t))
    )
  }

  function updateTierField(index: number, key: string, value: unknown) {
    setTiers((prev) => prev.map((t, i) => (i === index ? { ...t, [key]: value } : t)))
  }

  function addTier() {
    setTiers((prev) => [
      ...prev,
      {
        label: 'New Tier',
        featured: false,
        order: prev.length,
        combinedValue: null,
        saves: null,
        commitment: null,
        pricing: [],
        features: [],
        _expanded: true,
      },
    ])
  }

  async function saveTier(index: number) {
    const tier = tiers[index]
    const tempId = tier.id ?? `new-${index}`
    setSavingTierId(tempId)
    setError('')

    try {
      if (tier.id) {
        // Update existing tier
        const res = await fetch(`/api/services/tiers/${tier.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            label: tier.label,
            featured: tier.featured,
            order: tier.order,
            combinedValue: tier.combinedValue,
            saves: tier.saves,
            commitment: tier.commitment,
            pricing: tier.pricing,
            features: tier.features,
          }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error ?? 'Failed to save tier')
        }
        const updated = await res.json()
        setTiers((prev) => prev.map((t, i) => (i === index ? { ...updated, _expanded: tier._expanded } : t)))
      } else {
        // Create new tier
        const res = await fetch(`/api/services/${service.id}/tiers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            label: tier.label,
            featured: tier.featured,
            order: tier.order,
            combinedValue: tier.combinedValue,
            saves: tier.saves,
            commitment: tier.commitment,
            pricing: tier.pricing,
            features: tier.features,
          }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error ?? 'Failed to create tier')
        }
        const created = await res.json()
        setTiers((prev) =>
          prev.map((t, i) => (i === index ? { ...created, _expanded: tier._expanded } : t))
        )
      }
      setSuccess(`Tier "${tier.label}" saved`)
      setTimeout(() => setSuccess(''), 2500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save tier')
    } finally {
      setSavingTierId(null)
    }
  }

  async function deleteTier(index: number) {
    const tier = tiers[index]
    if (!tier.id) {
      setTiers((prev) => prev.filter((_, i) => i !== index))
      return
    }
    if (!confirm(`Delete tier "${tier.label}"?`)) return

    setError('')
    try {
      const res = await fetch(`/api/services/tiers/${tier.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Failed to delete tier')
      }
      setTiers((prev) => prev.filter((_, i) => i !== index))
    } catch (err) {
      // Keep the tier on screen — it still exists in the database
      setError(err instanceof Error ? err.message : 'Failed to delete tier')
    }
  }

  // Tier pricing helpers
  function addPricingRow(tierIndex: number) {
    updateTierField(tierIndex, 'pricing', [
      ...tiers[tierIndex].pricing,
      { model: 'monthly', price: 0 },
    ])
  }
  function updatePricing(tierIndex: number, pricingIndex: number, key: string, value: unknown) {
    const updated = tiers[tierIndex].pricing.map((p, i) =>
      i === pricingIndex ? { ...p, [key]: value } : p
    )
    updateTierField(tierIndex, 'pricing', updated)
  }
  function removePricing(tierIndex: number, pricingIndex: number) {
    updateTierField(
      tierIndex,
      'pricing',
      tiers[tierIndex].pricing.filter((_, i) => i !== pricingIndex)
    )
  }

  // Tier feature helpers
  function addFeatureRow(tierIndex: number) {
    updateTierField(tierIndex, 'features', [
      ...tiers[tierIndex].features,
      { text: '', order: tiers[tierIndex].features.length },
    ])
  }
  function updateFeature(tierIndex: number, featureIndex: number, value: string) {
    const updated = tiers[tierIndex].features.map((f, i) =>
      i === featureIndex ? { ...f, text: value } : f
    )
    updateTierField(tierIndex, 'features', updated)
  }
  function removeFeature(tierIndex: number, featureIndex: number) {
    updateTierField(
      tierIndex,
      'features',
      tiers[tierIndex].features.filter((_, i) => i !== featureIndex)
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* Basic fields */}
      <div
        style={{
          background: '#1a1a1a',
          border: '1px solid #2a2a2a',
          borderRadius: '10px',
          padding: '1.75rem',
        }}
      >
        <div className="sec-header" style={{ marginBottom: '1.25rem', display: 'inline-block' }}>
          Basic Info
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 200px' }}>
              <label style={labelStyle}>Category</label>
              <select
                value={form.categoryId}
                onChange={(e) => setField('categoryId', e.target.value)}
                className="form-input"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ flex: '2 1 300px' }}>
              <label style={labelStyle}>Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                className="form-input"
                required
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              className="form-input"
              rows={3}
              style={{ resize: 'vertical', fontFamily: 'inherit' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div>
              <label style={labelStyle}>Pricing Type</label>
              <select
                value={form.pricingType}
                onChange={(e) => setField('pricingType', e.target.value)}
                className="form-input"
                style={{ width: '180px' }}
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
                onChange={(e) => setField('serviceType', e.target.value)}
                className="form-input"
                style={{ width: '180px' }}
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
                onChange={(e) => setField('order', parseInt(e.target.value) || 0)}
                className="form-input"
                style={{ width: '90px' }}
                min={0}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setField('active', e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#4EC3C9', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: form.active ? '#3ECF8E' : '#8a8a8a' }}>
                  Active
                </span>
              </label>
            </div>
          </div>

          {error && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', padding: '0.6rem 0.85rem', color: '#f87171', fontSize: '12px' }}>
              {error}
            </div>
          )}
          {success && (
            <div style={{ background: 'rgba(62,207,142,0.1)', border: '1px solid rgba(62,207,142,0.3)', borderRadius: '6px', padding: '0.6rem 0.85rem', color: '#3ECF8E', fontSize: '12px' }}>
              {success}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={saveService}
              disabled={saving}
              className="btn-teal-solid"
              style={{ padding: '0.65rem 1.5rem', fontSize: '13px' }}
            >
              {saving ? 'Saving…' : 'Save Service'}
            </button>
            <button
              type="button"
              onClick={() => router.push('/admin/services')}
              className="btn-teal-outline"
              style={{ padding: '0.65rem 1.25rem', fontSize: '13px' }}
            >
              Back
            </button>
          </div>
        </div>
      </div>

      {/* Tiers */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <span className="sec-header">Tiers ({tiers.length})</span>
          <button
            type="button"
            onClick={addTier}
            className="btn-teal-outline"
            style={{ padding: '0.4rem 1rem', fontSize: '11px' }}
          >
            + Add Tier
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {tiers.length === 0 && (
            <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '10px', padding: '1.5rem', textAlign: 'center', color: '#5a5a5a', fontSize: '13px' }}>
              No tiers yet — click &quot;Add Tier&quot; to create one
            </div>
          )}

          {tiers.map((tier, i) => (
            <div
              key={tier.id ?? `new-${i}`}
              style={{ background: '#1a1a1a', border: `1px solid ${tier.featured ? '#4EC3C9' : '#2a2a2a'}`, borderRadius: '10px', overflow: 'hidden' }}
            >
              {/* Tier header row */}
              <div
                style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1.25rem', cursor: 'pointer', borderBottom: tier._expanded ? '1px solid #2a2a2a' : 'none' }}
                onClick={() => toggleTierExpand(i)}
              >
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#e8e8e8', flex: 1 }}>
                  {tier.label || 'Unnamed Tier'}
                </span>
                {tier.featured && (
                  <span style={{ fontSize: '10px', background: 'rgba(78,195,201,0.15)', color: '#4EC3C9', padding: '2px 8px', borderRadius: '10px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Featured
                  </span>
                )}
                <span style={{ fontSize: '12px', color: '#8a8a8a' }}>
                  {tier.pricing.length} price{tier.pricing.length !== 1 ? 's' : ''} · {tier.features.length} feature{tier.features.length !== 1 ? 's' : ''}
                </span>
                <span style={{ color: '#5a5a5a', fontSize: '14px' }}>{tier._expanded ? '▲' : '▼'}</span>
              </div>

              {/* Tier expanded content */}
              {tier._expanded && (
                <div style={{ padding: '1.25rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                    {/* Basic tier fields */}
                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <div style={{ flex: '2 1 200px' }}>
                        <label style={labelStyle}>Label</label>
                        <input
                          type="text"
                          value={tier.label}
                          onChange={(e) => updateTierField(i, 'label', e.target.value)}
                          className="form-input"
                          placeholder="e.g. Basic, Advanced, Premium"
                        />
                      </div>
                      <div style={{ flex: '1 1 80px' }}>
                        <label style={labelStyle}>Order</label>
                        <input
                          type="number"
                          value={tier.order}
                          onChange={(e) => updateTierField(i, 'order', parseInt(e.target.value) || 0)}
                          className="form-input"
                          style={{ width: '80px' }}
                          min={0}
                        />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={tier.featured}
                            onChange={(e) => updateTierField(i, 'featured', e.target.checked)}
                            style={{ width: '16px', height: '16px', accentColor: '#4EC3C9', cursor: 'pointer' }}
                          />
                          <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: tier.featured ? '#4EC3C9' : '#8a8a8a' }}>
                            Featured
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Combined service fields */}
                    {form.serviceType === 'combined' && (
                      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <div>
                          <label style={labelStyle}>Combined Value (JOD)</label>
                          <input
                            type="number"
                            value={tier.combinedValue ?? ''}
                            onChange={(e) => updateTierField(i, 'combinedValue', e.target.value ? parseFloat(e.target.value) : null)}
                            className="form-input"
                            style={{ width: '140px' }}
                            placeholder="0"
                            step="0.01"
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Saves (JOD)</label>
                          <input
                            type="number"
                            value={tier.saves ?? ''}
                            onChange={(e) => updateTierField(i, 'saves', e.target.value ? parseFloat(e.target.value) : null)}
                            className="form-input"
                            style={{ width: '140px' }}
                            placeholder="0"
                            step="0.01"
                          />
                        </div>
                        <div style={{ flex: '1 1 200px' }}>
                          <label style={labelStyle}>Commitment</label>
                          <input
                            type="text"
                            value={tier.commitment ?? ''}
                            onChange={(e) => updateTierField(i, 'commitment', e.target.value || null)}
                            className="form-input"
                            placeholder="e.g. 6-month minimum"
                          />
                        </div>
                      </div>
                    )}

                    {/* Pricing */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <label style={{ ...labelStyle, marginBottom: 0 }}>Pricing</label>
                        <button
                          type="button"
                          onClick={() => addPricingRow(i)}
                          style={{ fontSize: '11px', color: '#4EC3C9', background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                        >
                          + Add
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        {tier.pricing.map((p, pi) => (
                          <div key={pi} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <select
                              value={p.model}
                              onChange={(e) => updatePricing(i, pi, 'model', e.target.value)}
                              className="form-input"
                              style={{ width: '180px' }}
                            >
                              {PRICING_MODELS.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              value={p.price}
                              onChange={(e) => updatePricing(i, pi, 'price', parseFloat(e.target.value) || 0)}
                              className="form-input"
                              style={{ width: '120px' }}
                              placeholder="0"
                              step="0.01"
                              min={0}
                            />
                            <span style={{ fontSize: '12px', color: '#8a8a8a' }}>JOD</span>
                            <button
                              type="button"
                              onClick={() => removePricing(i, pi)}
                              style={{ color: '#5a5a5a', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1 }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        {tier.pricing.length === 0 && (
                          <div style={{ fontSize: '12px', color: '#5a5a5a' }}>No pricing rows</div>
                        )}
                      </div>
                    </div>

                    {/* Features */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <label style={{ ...labelStyle, marginBottom: 0 }}>Features</label>
                        <button
                          type="button"
                          onClick={() => addFeatureRow(i)}
                          style={{ fontSize: '11px', color: '#4EC3C9', background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                        >
                          + Add
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        {tier.features.map((f, fi) => (
                          <div key={fi} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                              type="text"
                              value={f.text}
                              onChange={(e) => updateFeature(i, fi, e.target.value)}
                              className="form-input"
                              placeholder="Feature description…"
                            />
                            <button
                              type="button"
                              onClick={() => removeFeature(i, fi)}
                              style={{ color: '#5a5a5a', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '16px', lineHeight: 1, flexShrink: 0 }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        {tier.features.length === 0 && (
                          <div style={{ fontSize: '12px', color: '#5a5a5a' }}>No features</div>
                        )}
                      </div>
                    </div>

                    {/* Tier actions */}
                    <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.25rem' }}>
                      <button
                        type="button"
                        onClick={() => saveTier(i)}
                        disabled={savingTierId === (tier.id ?? `new-${i}`)}
                        className="btn-teal-solid"
                        style={{ padding: '0.5rem 1.1rem', fontSize: '12px' }}
                      >
                        {savingTierId === (tier.id ?? `new-${i}`) ? 'Saving…' : 'Save Tier'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTier(i)}
                        style={{ padding: '0.5rem 1rem', fontSize: '12px', background: 'transparent', border: '1px solid #3a3a3a', borderRadius: '6px', color: '#8a8a8a', cursor: 'pointer', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}
                      >
                        Delete Tier
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
