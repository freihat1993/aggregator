import { db } from './db'
import {
  bundleCycles,
  bundleTotals,
  cartTotals,
  quoteLine,
  type BillingCycle,
  type PricingModel,
  type QuoteLine,
} from './pricing'

// Server side of audit S-04: turns what the client *chose* (a bundle + cycle,
// or tier ids + pricing models) into prices and totals read from the database.

export type PricedQuote = {
  bundleName: string
  billingCycle: BillingCycle | null
  totalOneOff: number | null
  totalMonthly: number | null
  /** Lines for the email and CRM */
  items: Array<{ label: string; price: number; type: string }>
  /** Stored on the quote for custom-builder requests */
  customItems: QuoteLine[] | null
}

type Result = { ok: true; quote: PricedQuote } | { ok: false; error: string }

export async function priceBundleQuote(bundleId: string, requestedCycle: BillingCycle | null | undefined): Promise<Result> {
  const bundle = await db.bundle.findUnique({
    where: { id: bundleId },
    include: { items: { orderBy: { order: 'asc' } }, pricing: true },
  })
  if (!bundle) return { ok: false, error: 'Unknown bundle' }
  if (!bundle.active) {
    return { ok: false, error: 'This bundle is no longer available — please refresh the page' }
  }

  const allowed = bundleCycles(bundle)
  const cycle = requestedCycle ?? allowed[0]
  if (!cycle || !allowed.includes(cycle)) {
    return { ok: false, error: 'This bundle is not available on that billing cycle' }
  }

  const totals = bundleTotals(bundle, cycle)
  return {
    ok: true,
    quote: {
      bundleName: bundle.name,
      billingCycle: cycle,
      totalOneOff: totals.quote.totalOneOff,
      totalMonthly: totals.quote.totalMonthly,
      items: bundle.items.map((i) => ({ label: i.label, price: i.price, type: i.type })),
      customItems: null,
    },
  }
}

export async function priceCustomQuote(selections: Array<{ tierId: string; model: PricingModel }>): Promise<Result> {
  // The cart can't hold the same tier + model twice, so duplicates are dropped
  const unique = [...new Map(selections.map((s) => [`${s.tierId}|${s.model}`, s])).values()]

  const tiers = await db.tier.findMany({
    where: { id: { in: unique.map((s) => s.tierId) } },
    include: { pricing: true, service: { include: { category: true } } },
  })
  const byId = new Map(tiers.map((t) => [t.id, t]))

  const lines: QuoteLine[] = []
  for (const { tierId, model } of unique) {
    const tier = byId.get(tierId)
    // Only what the public builder shows can be quoted
    if (!tier || !tier.service.active || !tier.service.category.active) {
      return { ok: false, error: 'One of the selected services is no longer available — please refresh the page' }
    }
    const line = quoteLine(tier.service, tier, model)
    if (!line) return { ok: false, error: `${tier.service.name} is not offered as ${model}` }
    lines.push(line)
  }

  const totals = cartTotals(lines)
  return {
    ok: true,
    quote: {
      bundleName: 'Custom Bundle',
      billingCycle: totals.billingCycle,
      totalOneOff: totals.quote.totalOneOff,
      totalMonthly: totals.quote.totalMonthly,
      items: lines.map((l) => ({ label: l.label, price: l.price, type: l.type })),
      customItems: lines.length ? lines : null,
    },
  }
}
