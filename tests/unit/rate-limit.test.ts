import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearFailures, clientIp, isBlocked, rateLimit, recordFailure } from '@/lib/rate-limit'

// The limiter keeps module-level state, so every test uses its own keys
let n = 0
const key = (name: string) => `${name}:${++n}`

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-10-11T09:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('rateLimit (fixed window)', () => {
  it('allows `limit` requests, then blocks with a Retry-After', () => {
    const k = key('quote')
    const results = Array.from({ length: 6 }, () => rateLimit(k, 5, 60_000))
    expect(results.slice(0, 5).every((r) => r.ok)).toBe(true)
    expect(results[5]).toEqual({ ok: false, retryAfterSec: 60 })
  })

  it('counts down Retry-After and opens again when the window ends', () => {
    const k = key('quote')
    for (let i = 0; i < 6; i++) rateLimit(k, 5, 60_000)
    vi.advanceTimersByTime(45_000)
    expect(rateLimit(k, 5, 60_000)).toEqual({ ok: false, retryAfterSec: 15 })
    vi.advanceTimersByTime(15_000)
    expect(rateLimit(k, 5, 60_000).ok).toBe(true)
  })

  it('keeps keys independent', () => {
    const a = key('a')
    const b = key('b')
    for (let i = 0; i < 3; i++) rateLimit(a, 2, 60_000)
    expect(rateLimit(a, 2, 60_000).ok).toBe(false)
    expect(rateLimit(b, 2, 60_000).ok).toBe(true)
  })

  it('survives a flood of distinct keys (expired buckets are pruned)', () => {
    for (let i = 0; i < 10_050; i++) rateLimit(key('flood'), 1, 1_000)
    vi.advanceTimersByTime(2_000)
    const k = key('after-flood')
    expect(rateLimit(k, 1, 1_000).ok).toBe(true)
    expect(rateLimit(k, 1, 1_000).ok).toBe(false)
  })
})

describe('failure counters (sign-in)', () => {
  it('blocks once failures reach the limit, and only failures count', () => {
    const k = key('login')
    expect(isBlocked(k, 3)).toBe(false)
    recordFailure(k, 60_000)
    recordFailure(k, 60_000)
    expect(isBlocked(k, 3)).toBe(false)
    recordFailure(k, 60_000)
    expect(isBlocked(k, 3)).toBe(true)
  })

  it('clearFailures resets immediately; the window also expires on its own', () => {
    const k = key('login')
    for (let i = 0; i < 3; i++) recordFailure(k, 60_000)
    clearFailures(k)
    expect(isBlocked(k, 3)).toBe(false)

    for (let i = 0; i < 3; i++) recordFailure(k, 60_000)
    vi.advanceTimersByTime(60_001)
    expect(isBlocked(k, 3)).toBe(false)
  })
})

describe('clientIp', () => {
  it('takes the leftmost X-Forwarded-For entry (set by Railway’s edge)', () => {
    expect(clientIp({ headers: new Headers({ 'x-forwarded-for': '203.0.113.7, 100.64.0.2' }) })).toBe('203.0.113.7')
  })

  it('accepts NextAuth’s plain header object, including array values', () => {
    expect(clientIp({ headers: { 'x-forwarded-for': ' 198.51.100.4 ' } })).toBe('198.51.100.4')
    expect(clientIp({ headers: { 'x-forwarded-for': ['192.0.2.1, 10.0.0.1'] } })).toBe('192.0.2.1')
  })

  it('falls back to X-Real-IP, then to "unknown"', () => {
    expect(clientIp({ headers: new Headers({ 'x-real-ip': '192.0.2.9' }) })).toBe('192.0.2.9')
    expect(clientIp({ headers: {} })).toBe('unknown')
    expect(clientIp(undefined)).toBe('unknown')
  })
})
