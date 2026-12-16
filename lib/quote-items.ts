// Quote.customItems is a JSON column. New quotes store server-built lines
// (lib/pricing.ts QuoteLine), but rows saved before the audit fixes could hold
// anything a client sent — including nulls or nested objects that crash React
// (audit S-09). Everything rendered in the admin panel goes through here.

export type DisplayItem = {
  label: string
  tierLabel: string | null
  price: number | null
  kind: string | null
}

const str = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function displayItems(json: unknown): DisplayItem[] {
  const raw: unknown[] = Array.isArray(json)
    ? json
    : json && typeof json === 'object'
      ? Object.values(json)
      : []

  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
    .slice(0, 100)
    .map((item) => {
      const label = str(item.name) ?? str(item.label) ?? '—'
      // Older builder quotes have no tierLabel; their label is "Service — Tier" (audit B-11)
      const tierLabel = str(item.tierLabel, 100) ?? (label.includes(' — ') ? label.split(' — ').pop()! : null)
      return { label, tierLabel, price: num(item.price), kind: str(item.model, 40) ?? str(item.type, 40) }
    })
}
