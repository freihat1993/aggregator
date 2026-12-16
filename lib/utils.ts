export function fmtJOD(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return n.toLocaleString('en-JO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' JOD'
}

/** Keeps the customer on their website's selection as they move between pages. */
export function siteHref(path: string, siteSlug?: string | null): string {
  return siteSlug ? `${path}?site=${siteSlug}` : path
}
