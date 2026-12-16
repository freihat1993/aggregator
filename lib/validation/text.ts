// PostgreSQL text columns cannot hold NUL (\u0000) and Prisma cannot encode a
// lone UTF-16 surrogate (e.g. "\ud800"). Either one, anywhere in a request,
// used to surface as an HTTP 500 — found by the fuzz tests. Requests carrying
// them are now rejected before any database call.

export function isStorableText(s: string) {
  return !s.includes('\u0000') && s.isWellFormed()
}

/** True if any string (key or value) inside a parsed JSON value can't be stored. */
export function containsUnstorableText(value: unknown): boolean {
  // Iterative walk: a 64 KB body can nest tens of thousands of levels deep
  const stack: unknown[] = [value]
  while (stack.length) {
    const v = stack.pop()
    if (typeof v === 'string') {
      if (!isStorableText(v)) return true
    } else if (Array.isArray(v)) {
      stack.push(...v)
    } else if (v && typeof v === 'object') {
      for (const [k, child] of Object.entries(v)) {
        if (!isStorableText(k)) return true
        stack.push(child)
      }
    }
  }
  return false
}

export const UNSTORABLE_TEXT_ERROR = 'Request contains characters that cannot be stored'

/** Route ids come straight from the URL; anything unusable is simply "not found". */
export function isUsableId(id: string) {
  return id.length > 0 && id.length <= 100 && isStorableText(id)
}
