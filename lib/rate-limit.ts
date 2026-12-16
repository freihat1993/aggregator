// Fixed-window, in-memory rate limiter. State lives in this server process, so
// it resets on redeploy and is per-instance if Railway ever runs more than one.
// It is a first line of defence; per-email limits in the database back it up.

type Bucket = { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()

function liveBucket(key: string, now: number) {
  // Opportunistic cleanup so the map can't grow without bound.
  if (buckets.size > 10_000) {
    buckets.forEach((b, k) => {
      if (b.resetAt <= now) buckets.delete(k)
    })
  }
  const bucket = buckets.get(key)
  return bucket && bucket.resetAt > now ? bucket : undefined
}

/** Counts this request and reports whether the key is over `limit` in the window. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now()
  const bucket = liveBucket(key, now)
  if (!bucket) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSec: 0 }
  }

  bucket.count += 1
  if (bucket.count > limit) {
    return { ok: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) }
  }
  return { ok: true, retryAfterSec: 0 }
}

// Failure-only counting, for login: successful attempts don't use up the budget.

/** True when `key` already has `limit` or more recorded failures in the window. */
export function isBlocked(key: string, limit: number) {
  const bucket = liveBucket(key, Date.now())
  return !!bucket && bucket.count >= limit
}

export function recordFailure(key: string, windowMs: number) {
  const now = Date.now()
  const bucket = liveBucket(key, now)
  if (bucket) bucket.count += 1
  else buckets.set(key, { count: 1, resetAt: now + windowMs })
}

export function clearFailures(key: string) {
  buckets.delete(key)
}

type HeaderSource = Headers | Record<string, string | string[] | undefined>

function header(headers: HeaderSource, name: string) {
  if (headers instanceof Headers) return headers.get(name)
  const value = headers[name]
  return Array.isArray(value) ? value[0] : (value ?? null)
}

// Railway's edge strips any client-supplied X-Forwarded-For and writes its own,
// so the leftmost entry is the real client IP (Railway's documented guidance —
// X-Real-IP can hold a CDN address instead). Re-check this if the app ever moves
// behind a different proxy: elsewhere the leftmost entry may be client-controlled.
export function clientIp(source: { headers?: HeaderSource } | undefined) {
  if (!source?.headers) return 'unknown'
  const forwarded = header(source.headers, 'x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return header(source.headers, 'x-real-ip') ?? 'unknown'
}
