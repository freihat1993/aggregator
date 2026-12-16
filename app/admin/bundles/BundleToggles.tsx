'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function BundleToggles({
  bundleId,
  field,
  value,
  apiBase = '/api/bundles',
}: {
  bundleId: string
  field: 'featured' | 'active'
  value: boolean
  apiBase?: string
}) {
  const router = useRouter()
  const [current, setCurrent] = useState(value)
  const [loading, setLoading] = useState(false)

  async function toggle() {
    setLoading(true)
    const newVal = !current
    setCurrent(newVal)

    try {
      const res = await fetch(`${apiBase}/${bundleId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: newVal }),
      })
      // fetch only throws on network errors — a 401/500 must revert too
      if (!res.ok) throw new Error(`Toggle failed (${res.status})`)
      router.refresh()
    } catch (err) {
      setCurrent(!newVal) // revert
      alert(`Could not update "${field}". ${err instanceof Error ? err.message : ''}`.trim())
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      style={{
        width: '36px',
        height: '20px',
        borderRadius: '10px',
        border: 'none',
        background: current ? '#4EC3C9' : '#2a2a2a',
        cursor: loading ? 'default' : 'pointer',
        position: 'relative',
        transition: 'background 0.2s',
        opacity: loading ? 0.6 : 1,
        flexShrink: 0,
      }}
      title={`${field}: ${current ? 'on' : 'off'}`}
    >
      <span
        style={{
          position: 'absolute',
          top: '3px',
          left: current ? '18px' : '3px',
          width: '14px',
          height: '14px',
          borderRadius: '50%',
          background: '#fff',
          transition: 'left 0.2s',
        }}
      />
    </button>
  )
}
