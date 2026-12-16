'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Option = { id: string; name: string; active: boolean }
type CategoryOption = { id: string; name: string; services: Option[] }

type WebsiteFormData = {
  name: string
  slug: string
  url: string
  crmSourceId: string
  showAll: boolean
  active: boolean
  serviceIds: string[]
  bundleIds: string[]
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

const sectionStyle: React.CSSProperties = {
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: '10px',
  padding: '1.5rem',
}

const checkStyle: React.CSSProperties = { width: '16px', height: '16px', accentColor: '#4EC3C9', cursor: 'pointer', flexShrink: 0 }

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')

function CheckRow({ option, checked, onChange }: { option: Option; checked: boolean; onChange: () => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', minWidth: 0 }}>
      <input type="checkbox" checked={checked} onChange={onChange} style={checkStyle} />
      <span style={{ fontSize: '13px', fontWeight: 600, color: checked ? '#e8e8e8' : '#8a8a8a', overflowWrap: 'anywhere' }}>
        {option.name}
        {!option.active && <span style={{ color: '#5a5a5a', fontWeight: 400 }}> (inactive)</span>}
      </span>
    </label>
  )
}

export default function WebsiteForm({
  initialData,
  websiteId,
  mode,
  categories,
  bundles,
}: {
  initialData?: Partial<WebsiteFormData>
  websiteId?: string
  mode: 'new' | 'edit'
  categories: CategoryOption[]
  bundles: Option[]
}) {
  const router = useRouter()

  const [form, setForm] = useState<WebsiteFormData>({
    name: initialData?.name ?? '',
    slug: initialData?.slug ?? '',
    url: initialData?.url ?? '',
    crmSourceId: initialData?.crmSourceId ?? '',
    showAll: initialData?.showAll ?? false,
    active: initialData?.active ?? true,
    serviceIds: initialData?.serviceIds ?? [],
    bundleIds: initialData?.bundleIds ?? [],
  })
  const [slugEdited, setSlugEdited] = useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function setField<K extends keyof WebsiteFormData>(key: K, value: WebsiteFormData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function setName(name: string) {
    setForm((prev) => ({ ...prev, name, slug: slugEdited ? prev.slug : toSlug(name) }))
  }

  function toggle(key: 'serviceIds' | 'bundleIds', id: string) {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].includes(id) ? prev[key].filter((v) => v !== id) : [...prev[key], id],
    }))
  }

  function toggleCategory(category: CategoryOption) {
    const ids = category.services.map((s) => s.id)
    setForm((prev) => {
      const allOn = ids.every((id) => prev.serviceIds.includes(id))
      return {
        ...prev,
        serviceIds: allOn
          ? prev.serviceIds.filter((id) => !ids.includes(id))
          : [...new Set([...prev.serviceIds, ...ids])],
      }
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      const res = await fetch(mode === 'new' ? '/api/websites' : `/api/websites/${websiteId}`, {
        method: mode === 'new' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, crmSourceId: form.crmSourceId.trim() === '' ? null : Number(form.crmSourceId) }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Failed to save website')
      }

      router.push('/admin/websites')
      router.refresh()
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
              <div style={{ flex: '2 1 250px' }}>
                <label style={labelStyle} htmlFor="website-name">Website Name</label>
                <input
                  id="website-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={120}
                  className="form-input"
                  placeholder="e.g. Website B"
                />
              </div>
              <div style={{ flex: '1 1 200px' }}>
                <label style={labelStyle} htmlFor="website-slug">Link Name</label>
                <input
                  id="website-slug"
                  type="text"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugEdited(true)
                    setField('slug', e.target.value)
                  }}
                  required
                  maxLength={60}
                  className="form-input"
                  placeholder="website-b"
                  style={{ fontFamily: 'monospace' }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle} htmlFor="website-url">Website Address (optional)</label>
              <input
                id="website-url"
                type="text"
                value={form.url}
                onChange={(e) => setField('url', e.target.value)}
                maxLength={300}
                className="form-input"
                placeholder="https://www.example.com"
              />
            </div>

            <div>
              <label style={labelStyle} htmlFor="website-crm-source">CRM Source ID (optional)</label>
              <input
                id="website-crm-source"
                type="number"
                min={1}
                step={1}
                value={form.crmSourceId}
                onChange={(e) => setField('crmSourceId', e.target.value)}
                className="form-input"
                placeholder="e.g. 4"
                style={{ maxWidth: '160px' }}
              />
              <p style={{ color: '#8a8a8a', fontSize: '12px', marginTop: '0.4rem' }}>
                The number of this website&apos;s lead source in the CRM (CRM → Setup → Leads → Sources). Quotes from this
                website become CRM leads with that source.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.showAll}
                  onChange={(e) => setField('showAll', e.target.checked)}
                  style={checkStyle}
                />
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: form.showAll ? '#4EC3C9' : '#8a8a8a' }}>
                  Show all services and bundles
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setField('active', e.target.checked)}
                  style={checkStyle}
                />
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: form.active ? '#3ECF8E' : '#8a8a8a' }}>
                  Active
                </span>
              </label>
            </div>
          </div>
        </div>

        {form.showAll ? (
          <div style={{ ...sectionStyle, color: '#8a8a8a', fontSize: '13px' }}>
            This website shows every active service and bundle, including any you add later.
          </div>
        ) : (
          <>
            {/* Services */}
            <div style={sectionStyle}>
              <div style={{ marginBottom: '1.25rem' }}>
                <span className="sec-header">Services ({form.serviceIds.length})</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {categories.map((category) => (
                  <div key={category.id}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.6rem' }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#4EC3C9' }}>
                        {category.name}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCategory(category)}
                        style={{ background: 'transparent', border: 'none', color: '#8a8a8a', cursor: 'pointer', fontSize: '11px', fontWeight: 600, padding: 0, flexShrink: 0 }}
                      >
                        {category.services.every((s) => form.serviceIds.includes(s.id)) ? 'Clear all' : 'Select all'}
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.5rem 1rem' }}>
                      {category.services.map((service) => (
                        <CheckRow
                          key={service.id}
                          option={service}
                          checked={form.serviceIds.includes(service.id)}
                          onChange={() => toggle('serviceIds', service.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bundles */}
            <div style={sectionStyle}>
              <div style={{ marginBottom: '1.25rem' }}>
                <span className="sec-header">Bundles ({form.bundleIds.length})</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.5rem 1rem' }}>
                {bundles.map((bundle) => (
                  <CheckRow
                    key={bundle.id}
                    option={bundle}
                    checked={form.bundleIds.includes(bundle.id)}
                    onChange={() => toggle('bundleIds', bundle.id)}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {/* Error + Submit */}
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', padding: '0.6rem 0.85rem', color: '#f87171', fontSize: '13px' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            type="submit"
            disabled={saving}
            className="btn-teal-solid"
            style={{ padding: '0.7rem 1.75rem', fontSize: '13px' }}
          >
            {saving ? 'Saving…' : mode === 'new' ? 'Create Website' : 'Save Website'}
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/websites')}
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
