'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type TierPricingData = { model: string; price: number }
type TierData = { id: string; label: string; featured: boolean; pricing: TierPricingData[] }
type ServiceData = { id: string; name: string; pricingType: string; tiers: TierData[] }
type CategoryData = { id: string; name: string; services: ServiceData[] }

type BundleItem = { label: string; price: number; type: string; order?: number }
type BundlePricing = {
  bundlePrice?: number | null
  originalPrice?: number | null
  annualMonthly?: number | null
  annualSavingsPerMonth?: number | null
  oneOffPrice?: number | null
  monthlyPrice?: number | null
  savings?: number | null
  commitment?: string | null
}

type BundleFormData = {
  name: string
  tagline: string
  icon: string
  tag: string
  tagColor: string
  featured: boolean
  active: boolean
  cycles: string[]
  items: BundleItem[]
  pricing: BundlePricing
}

const ALL_CYCLES = ['monthly', 'annual', 'one-off']

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: '#8a8a8a',
  marginBottom: '0.4rem',
}

const sectionStyle: React.CSSProperties = {
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: '10px',
  padding: '1.5rem',
}

function modelToType(model: string): string {
  if (model === 'one-off' || model === 'hourly') return 'one-off'
  return 'monthly'
}

function modelLabel(model: string): string {
  const map: Record<string, string> = {
    'monthly': 'Monthly',
    'one-off': 'One-Off',
    'managed-monthly': 'Managed Monthly',
    'managed-annual': 'Managed Annual',
    'hourly': 'Hourly',
  }
  return map[model] ?? model
}

export default function BundleForm({
  initialData,
  bundleId,
  mode,
  categories = [],
}: {
  initialData?: Partial<BundleFormData>
  bundleId?: string
  mode: 'new' | 'edit'
  categories?: CategoryData[]
}) {
  const router = useRouter()

  const [form, setForm] = useState<BundleFormData>({
    name: initialData?.name ?? '',
    tagline: initialData?.tagline ?? '',
    icon: initialData?.icon ?? '📦',
    tag: initialData?.tag ?? 'Monthly',
    tagColor: initialData?.tagColor ?? '#4EC3C9',
    featured: initialData?.featured ?? false,
    active: initialData?.active ?? true,
    cycles: initialData?.cycles ?? ['monthly', 'annual'],
    items: initialData?.items ?? [],
    pricing: initialData?.pricing ?? {},
  })

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Picker state
  const [pickerCatId, setPickerCatId] = useState('')
  const [pickerSvcId, setPickerSvcId] = useState('')
  const [pickerTierId, setPickerTierId] = useState('')
  const [pickerModel, setPickerModel] = useState('')

  const pickerCat = categories.find((c) => c.id === pickerCatId)
  const pickerSvc = pickerCat?.services.find((s) => s.id === pickerSvcId)
  const pickerTier = pickerSvc?.tiers.find((t) => t.id === pickerTierId)
  const pickerModelOptions = pickerTier?.pricing ?? []

  function handlePickerCat(id: string) {
    setPickerCatId(id)
    setPickerSvcId('')
    setPickerTierId('')
    setPickerModel('')
  }
  function handlePickerSvc(id: string) {
    setPickerSvcId(id)
    setPickerTierId('')
    setPickerModel('')
  }
  function handlePickerTier(id: string) {
    setPickerTierId(id)
    const svc = pickerCat?.services.find((s) => s.id === pickerSvcId)
    const tier = svc?.tiers.find((t) => t.id === id)
    // Auto-select model if only one option
    if (tier && tier.pricing.length === 1) {
      setPickerModel(tier.pricing[0].model)
    } else {
      setPickerModel('')
    }
  }

  function addFromPicker() {
    if (!pickerSvc || !pickerTier || !pickerModel) return
    const pricing = pickerTier.pricing.find((p) => p.model === pickerModel)
    if (!pricing) return

    const label = `${pickerSvc.name} — ${pickerTier.label}`
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          label,
          price: pricing.price,
          type: modelToType(pickerModel),
          order: prev.items.length,
        },
      ],
    }))
    // Reset tier/model but keep category+service for quick multi-tier adds
    setPickerTierId('')
    setPickerModel('')
  }

  function setField(key: keyof BundleFormData, value: unknown) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function toggleCycle(cycle: string) {
    setForm((prev) => ({
      ...prev,
      cycles: prev.cycles.includes(cycle)
        ? prev.cycles.filter((c) => c !== cycle)
        : [...prev.cycles, cycle],
    }))
  }

  function updateItem(index: number, key: keyof BundleItem, value: unknown) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }))
  }
  function removeItem(index: number) {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }))
  }

  function setPricingField(key: keyof BundlePricing, value: unknown) {
    setForm((prev) => ({
      ...prev,
      pricing: { ...prev.pricing, [key]: value === '' ? null : value },
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      const payload = {
        ...form,
        items: form.items.map((item, i) => ({ ...item, order: item.order ?? i })),
      }

      let res: Response
      if (mode === 'new') {
        res = await fetch('/api/bundles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      } else {
        res = await fetch(`/api/bundles/${bundleId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      }

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Failed to save bundle')
      }

      router.push('/admin/bundles')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* Basic Info */}
        <div style={sectionStyle}>
          <div className="sec-header" style={{ marginBottom: '1.25rem', display: 'inline-block' }}>
            Basic Info
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div style={{ flex: '3 1 250px' }}>
                <label style={labelStyle}>Bundle Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  required
                  className="form-input"
                  placeholder="e.g. Digital Starter Bundle"
                />
              </div>
              <div style={{ flex: '1 1 80px' }}>
                <label style={labelStyle}>Icon</label>
                <input
                  type="text"
                  value={form.icon}
                  onChange={(e) => setField('icon', e.target.value)}
                  className="form-input"
                  placeholder="🚀"
                  style={{ fontSize: '20px', textAlign: 'center' }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setField('tagline', e.target.value)}
                required
                className="form-input"
                placeholder="Short description of this bundle…"
              />
            </div>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <label style={labelStyle}>Tag Text</label>
                <input
                  type="text"
                  value={form.tag}
                  onChange={(e) => setField('tag', e.target.value)}
                  className="form-input"
                  style={{ width: '150px' }}
                  placeholder="e.g. Monthly"
                />
              </div>
              <div>
                <label style={labelStyle}>Tag Color</label>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="color"
                    value={form.tagColor}
                    onChange={(e) => setField('tagColor', e.target.value)}
                    style={{ width: '40px', height: '36px', background: 'none', border: '1px solid #2a2a2a', borderRadius: '6px', cursor: 'pointer', padding: '2px' }}
                  />
                  <input
                    type="text"
                    value={form.tagColor}
                    onChange={(e) => setField('tagColor', e.target.value)}
                    className="form-input"
                    style={{ width: '100px', fontFamily: 'monospace' }}
                    placeholder="#4EC3C9"
                  />
                  <span
                    style={{
                      background: form.tagColor + '22',
                      color: form.tagColor,
                      border: `1px solid ${form.tagColor}44`,
                      borderRadius: '4px',
                      padding: '3px 10px',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {form.tag || 'Preview'}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setField('featured', e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#4EC3C9', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: form.featured ? '#4EC3C9' : '#8a8a8a' }}>
                  Featured
                </span>
              </label>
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
        </div>

        {/* Billing Cycles */}
        <div style={sectionStyle}>
          <div className="sec-header" style={{ marginBottom: '1.25rem', display: 'inline-block' }}>
            Billing Cycles
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            {ALL_CYCLES.map((cycle) => (
              <label key={cycle} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.cycles.includes(cycle)}
                  onChange={() => toggleCycle(cycle)}
                  style={{ width: '16px', height: '16px', accentColor: '#4EC3C9', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '13px', fontWeight: 600, color: form.cycles.includes(cycle) ? '#e8e8e8' : '#8a8a8a', textTransform: 'capitalize' }}>
                  {cycle}
                </span>
              </label>
            ))}
          </div>
          {form.cycles.length === 0 && (
            <p style={{ fontSize: '12px', color: '#f87171', marginTop: '0.5rem' }}>
              At least one cycle is required
            </p>
          )}
        </div>

        {/* Bundle Items */}
        <div style={sectionStyle}>
          <div style={{ marginBottom: '1.25rem' }}>
            <span className="sec-header">Bundle Items ({form.items.length})</span>
          </div>

          {/* Service Picker */}
          {categories.length > 0 && (
            <div
              style={{
                background: '#111',
                border: '1px solid #2a2a2a',
                borderRadius: '8px',
                padding: '1rem',
                marginBottom: '1rem',
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#4EC3C9',
                  marginBottom: '0.75rem',
                }}
              >
                Add from Services
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                {/* Category */}
                <div style={{ flex: '1 1 140px' }}>
                  <label style={{ ...labelStyle, marginBottom: '0.3rem' }}>Category</label>
                  <select
                    value={pickerCatId}
                    onChange={(e) => handlePickerCat(e.target.value)}
                    className="form-input"
                  >
                    <option value="">Select…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Service */}
                <div style={{ flex: '2 1 180px' }}>
                  <label style={{ ...labelStyle, marginBottom: '0.3rem' }}>Service</label>
                  <select
                    value={pickerSvcId}
                    onChange={(e) => handlePickerSvc(e.target.value)}
                    className="form-input"
                    disabled={!pickerCatId}
                  >
                    <option value="">Select…</option>
                    {pickerCat?.services.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                {/* Tier */}
                <div style={{ flex: '1 1 140px' }}>
                  <label style={{ ...labelStyle, marginBottom: '0.3rem' }}>Tier</label>
                  <select
                    value={pickerTierId}
                    onChange={(e) => handlePickerTier(e.target.value)}
                    className="form-input"
                    disabled={!pickerSvcId}
                  >
                    <option value="">Select…</option>
                    {pickerSvc?.tiers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}{t.featured ? ' ★' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pricing Model (only show if multiple options) */}
                {pickerModelOptions.length > 1 && (
                  <div style={{ flex: '1 1 160px' }}>
                    <label style={{ ...labelStyle, marginBottom: '0.3rem' }}>Pricing</label>
                    <select
                      value={pickerModel}
                      onChange={(e) => setPickerModel(e.target.value)}
                      className="form-input"
                    >
                      <option value="">Select…</option>
                      {pickerModelOptions.map((p) => (
                        <option key={p.model} value={p.model}>
                          {modelLabel(p.model)} — {p.price} JOD
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Price preview when model auto-selected */}
                {pickerTier && pickerModel && pickerModelOptions.length === 1 && (
                  <div style={{ fontSize: '13px', color: '#4EC3C9', fontWeight: 700, paddingBottom: '0.6rem', whiteSpace: 'nowrap' }}>
                    {pickerModelOptions[0].price} JOD / {modelLabel(pickerModel)}
                  </div>
                )}

                <button
                  type="button"
                  onClick={addFromPicker}
                  disabled={!pickerSvcId || !pickerTierId || !pickerModel}
                  className="btn-teal-solid"
                  style={{ padding: '0.55rem 1.1rem', fontSize: '12px', flexShrink: 0 }}
                >
                  + Add
                </button>
              </div>
            </div>
          )}

          {/* Items list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {form.items.length === 0 && (
              <div style={{ color: '#5a5a5a', fontSize: '13px' }}>No items yet — pick a service above</div>
            )}
            {form.items.map((item, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'center',
                  padding: '0.5rem',
                  background: '#111',
                  borderRadius: '6px',
                  border: '1px solid #222',
                }}
              >
                <span style={{ color: '#5a5a5a', fontSize: '12px', minWidth: '20px', textAlign: 'center' }}>
                  {i + 1}
                </span>
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => updateItem(i, 'label', e.target.value)}
                  className="form-input"
                  placeholder="Item label…"
                  style={{ flex: 3 }}
                />
                <input
                  type="number"
                  value={item.price}
                  onChange={(e) => updateItem(i, 'price', parseFloat(e.target.value) || 0)}
                  className="form-input"
                  style={{ width: '100px' }}
                  placeholder="0"
                  step="0.01"
                  min={0}
                />
                <span style={{ fontSize: '12px', color: '#8a8a8a', flexShrink: 0 }}>JOD</span>
                <select
                  value={item.type}
                  onChange={(e) => updateItem(i, 'type', e.target.value)}
                  className="form-input"
                  style={{ width: '120px' }}
                >
                  <option value="monthly">Monthly</option>
                  <option value="one-off">One-Off</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeItem(i)}
                  style={{ color: '#5a5a5a', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '18px', lineHeight: 1, flexShrink: 0, padding: '0 4px' }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Pricing */}
        <div style={sectionStyle}>
          <div className="sec-header" style={{ marginBottom: '1.25rem', display: 'inline-block' }}>
            Pricing
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
            {(
              [
                { key: 'bundlePrice', label: 'Bundle Price (monthly)' },
                { key: 'originalPrice', label: 'Original Price (monthly)' },
                { key: 'monthlyPrice', label: 'Monthly Price (mixed)' },
                { key: 'annualMonthly', label: 'Annual (per month)' },
                { key: 'annualSavingsPerMonth', label: 'Annual Savings /mo' },
                { key: 'oneOffPrice', label: 'One-Off Price' },
                { key: 'savings', label: 'Savings' },
              ] as const
            ).map(({ key, label }) => (
              <div key={key}>
                <label style={labelStyle}>{label}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input
                    type="number"
                    value={(form.pricing[key] as number | null | undefined) ?? ''}
                    onChange={(e) =>
                      setPricingField(key, e.target.value ? parseFloat(e.target.value) : null)
                    }
                    className="form-input"
                    placeholder="—"
                    step="0.01"
                    min={0}
                  />
                  <span style={{ fontSize: '11px', color: '#5a5a5a', flexShrink: 0 }}>JOD</span>
                </div>
              </div>
            ))}
            <div>
              <label style={labelStyle}>Commitment</label>
              <input
                type="text"
                value={form.pricing.commitment ?? ''}
                onChange={(e) => setPricingField('commitment', e.target.value || null)}
                className="form-input"
                placeholder="e.g. 6-month minimum"
              />
            </div>
          </div>
        </div>

        {/* Error + Submit */}
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', padding: '0.6rem 0.85rem', color: '#f87171', fontSize: '13px' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            type="submit"
            disabled={saving || form.cycles.length === 0}
            className="btn-teal-solid"
            style={{ padding: '0.7rem 1.75rem', fontSize: '13px' }}
          >
            {saving ? 'Saving…' : mode === 'new' ? 'Create Bundle' : 'Save Bundle'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/bundles')}
            className="btn-teal-outline"
            style={{ padding: '0.7rem 1.25rem', fontSize: '13px' }}
          >
            Cancel
          </button>
        </div>
      </div>
    </form>
  )
}
