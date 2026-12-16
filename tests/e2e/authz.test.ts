import { describe, expect, it } from 'vitest'
import { baseUrl } from './helpers'

// Every endpoint that changes data or returns client data must refuse a
// request without a valid session — regardless of whether the id exists or the
// body is valid. Keep this list in step with app/api when routes are added.
const PROTECTED: Array<[string, string]> = [
  ['GET', '/api/quotes'],
  ['GET', '/api/quotes/any-id'],
  ['PATCH', '/api/quotes/any-id'],
  ['POST', '/api/bundles'],
  ['PUT', '/api/bundles/any-id'],
  ['PATCH', '/api/bundles/any-id'],
  ['DELETE', '/api/bundles/any-id'],
  ['POST', '/api/services'],
  ['PUT', '/api/services/any-id'],
  ['DELETE', '/api/services/any-id'],
  ['POST', '/api/services/any-id/tiers'],
  ['PUT', '/api/services/tiers/any-id'],
  ['DELETE', '/api/services/tiers/any-id'],
  ['GET', '/api/websites'],
  ['POST', '/api/websites'],
  ['GET', '/api/websites/any-id'],
  ['PUT', '/api/websites/any-id'],
  ['PATCH', '/api/websites/any-id'],
  ['POST', '/api/admin/password'],
]

const call = (method: string, path: string, cookie?: string) =>
  fetch(`${baseUrl()}${path}`, {
    method,
    redirect: 'manual',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: method === 'GET' || method === 'DELETE' ? undefined : '{}',
  })

describe('authorisation matrix', () => {
  it.each(PROTECTED)('%s %s without a session -> 401', async (method, path) => {
    expect((await call(method, path)).status).toBe(401)
  })

  it.each(PROTECTED)('%s %s with a forged, unsigned session cookie -> 401', async (method, path) => {
    // alg "none" JWT — NextAuth must reject anything it did not encrypt itself
    const forged = 'next-auth.session-token=eyJhbGciOiJub25lIn0.eyJlbWFpbCI6ImFkbWluQGhvbGRpbmctY29tcGFueS5leGFtcGxlIn0.'
    expect((await call(method, path, forged)).status).toBe(401)
  })
})
