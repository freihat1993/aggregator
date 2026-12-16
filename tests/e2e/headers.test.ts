import { describe, expect, it } from 'vitest'
import { baseUrl } from './helpers'

describe('security headers (S-08)', () => {
  it.each(['/', '/build', '/admin/login', '/api/bundles'])('%s sends the security headers', async (path) => {
    const res = await fetch(`${baseUrl()}${path}`, { redirect: 'manual' })
    const h = res.headers
    expect(h.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(h.get('content-security-policy')).toContain("object-src 'none'")
    expect(h.get('content-security-policy')).not.toContain('unsafe-eval')
    expect(h.get('x-frame-options')).toBe('DENY')
    expect(h.get('x-content-type-options')).toBe('nosniff')
    expect(h.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(h.get('permissions-policy')).toContain('camera=()')
    expect(h.get('strict-transport-security')).toContain('max-age=')
    expect(h.get('x-powered-by')).toBeNull()
  })
})
