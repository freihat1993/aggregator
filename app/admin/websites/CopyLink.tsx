'use client'

import { useState } from 'react'

export default function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The link stays visible beside the button and can be selected by hand
      setCopied(false)
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
      <span style={{ fontSize: '12px', color: '#8a8a8a', fontFamily: 'monospace', overflowWrap: 'anywhere' }}>{link}</span>
      <button
        type="button"
        onClick={copy}
        className="btn-teal-outline"
        style={{ padding: '0.3rem 0.7rem', fontSize: '11px', flexShrink: 0 }}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}
