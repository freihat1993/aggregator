// Single source of truth for quote pricing, shared by the client components
// (to display totals) and POST /api/quotes (to compute the totals that are
// stored, emailed and sent to the CRM). The server never trusts prices or
// totals from the browser (audit S-04). Keep this file free of server imports.

// ── Billing cycles (audit B-05) ──────────────────────────────────

export const BILLING_CYCLES = ['monthly', 'annual', 'one-off'] as const
export type BillingCycle = (typeof BILLING_CYCLES)[number]

const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: 'Monthly',
  annual: 'Annual (billed yearly)',
  'one-off': 'One-Time',
}

/** Display label for a stored cycle key. Unknown values (old rows) pass through. */
export function cycleLabel(cycle: string | null | undefined): string | null {
  if (!cycle) return null
  return CYCLE_LABELS[cycle as BillingCycle] ?? cycle
}

// ── Bundles ──────────────────────────────────────────────────────

export interface BundlePricingFields {
  bundlePrice: number | null
  annualMonthly: number | null
  annualSavingsPerMonth: number | null
  oneOffPrice: number | null
  monthlyPrice: number | null
}

export interface BundleForPricing {
  cycles: string[]
  pricing: BundlePricingFields | null
}

/** Cycles a client may pick for this bundle, in the checkout's preferred order. */
export function bundleCycles(bundle: BundleForPricing): BillingCycle[] {
  const cycles: BillingCycle[] = []
  if (bundle.cycles.includes('monthly')) cycles.push('monthly')
  if (bundle.cycles.includes('annual')) cycles.push('annual')
  if (bundle.cycles.includes('one-off') || !!bundle.pricing?.oneOffPrice) cycles.push('one-off')
  return cycles
}

export function bundleTotals(bundle: BundleForPricing, cycle: BillingCycle) {
  const p = bundle.pricing
  const oneOffTotal = p?.oneOffPrice ?? (bundle.cycles[0] === 'one-off' ? (p?.bundlePrice ?? 0) : 0)
  const monthlyTotal = cycle === 'annual' ? (p?.annualMonthly ?? 0) : (p?.bundlePrice ?? p?.monthlyPrice ?? 0)
  const savingsPerMonth = cycle === 'annual' ? (p?.annualSavingsPerMonth ?? 0) : 0
  const annualTotal = cycle === 'annual' ? (p?.annualMonthly ?? 0) * 12 : 0
  // One-off-only bundles have no recurring part, whatever the cycle says
  const hasRecurring = monthlyTotal > 0 && bundle.cycles[0] !== 'one-off'

  return {
    oneOffTotal,
    monthlyTotal,
    savingsPerMonth,
    annualTotal,
    hasRecurring,
    /** What a quote stores: null rather than 0 for parts that don't apply */
    quote: {
      totalOneOff: oneOffTotal > 0 ? oneOffTotal : null,
      totalMonthly: hasRecurring ? monthlyTotal : null,
    },
  }
}

/**
 * Splits the discounted annual monthly price across the bundle's monthly
 * lines in proportion to their list prices, so the lines add up exactly to
 * the total shown (audit B-07). Rounding is to fils; the last line absorbs
 * the remainder.
 */
export function annualLinePrices(listPrices: number[], annualMonthly: number): number[] {
  const sum = listPrices.reduce((s, x) => s + x, 0)
  if (sum <= 0 || listPrices.length === 0) return listPrices
  const scaled = listPrices.map((x) => Math.round((x / sum) * annualMonthly * 100) / 100)
  const drift = Math.round((annualMonthly - scaled.reduce((s, x) => s + x, 0)) * 100) / 100
  scaled[scaled.length - 1] = Math.round((scaled[scaled.length - 1] + drift) * 100) / 100
  return scaled
}

// ── Custom builder ───────────────────────────────────────────────

export const PRICING_MODELS = ['monthly', 'one-off', 'managed-monthly', 'managed-annual', 'hourly'] as const
export type PricingModel = (typeof PRICING_MODELS)[number]
export type LineType = 'monthly' | 'one-off' | 'hourly'

/** Which pricing models the builder offers for a service's pricingType. */
export function modelsForService(pricingType: string): PricingModel[] {
  switch (pricingType) {
    case 'monthly':
      return ['monthly']
    case 'both':
      return ['one-off', 'managed-monthly', 'managed-annual']
    case 'hourly':
      return ['hourly']
    default:
      return ['one-off']
  }
}

export interface ServiceForPricing {
  name: string
  pricingType: string
}

export interface TierForPricing {
  id: string
  label: string
  pricing: Array<{ model: string; price: number }>
}

// A type alias (not an interface) so it is assignable to Prisma's Json input
export type QuoteLine = {
  tierId: string
  model: PricingModel
  label: string
  tierLabel: string
  type: LineType
  /** 0 means "priced at scoping" (consulting, or a tier without that price) */
  price: number
}

/** Builds the cart line for one tier + model, or null if the service doesn't offer that model. */
export function quoteLine(service: ServiceForPricing, tier: TierForPricing, model: string): QuoteLine | null {
  const allowed = modelsForService(service.pricingType)
  if (!allowed.includes(model as PricingModel)) return null
  const m = model as PricingModel

  if (m === 'hourly') {
    // Consulting is quoted at scoping — the hourly rate is shown, never summed
    return { tierId: tier.id, model: m, label: tier.label, tierLabel: 'Consulting', type: 'hourly', price: 0 }
  }

  const price = tier.pricing.find((p) => p.model === m)?.price ?? 0
  return {
    tierId: tier.id,
    model: m,
    label: `${service.name} — ${tier.label}`,
    tierLabel: tier.label,
    type: m === 'one-off' ? 'one-off' : 'monthly',
    price,
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function cartTotals(lines: Array<Pick<QuoteLine, 'type' | 'price'>>) {
  const oneOffTotal = round2(lines.filter((l) => l.type === 'one-off').reduce((s, l) => s + l.price, 0))
  const monthlyTotal = round2(lines.filter((l) => l.type === 'monthly').reduce((s, l) => s + l.price, 0))
  // A custom quote is "monthly" if anything recurs, otherwise one-off
  const billingCycle: BillingCycle | null = monthlyTotal > 0 || lines.some((l) => l.type === 'monthly')
    ? 'monthly'
    : lines.some((l) => l.type === 'one-off')
      ? 'one-off'
      : null

  return {
    oneOffTotal,
    monthlyTotal,
    billingCycle,
    quote: {
      totalOneOff: oneOffTotal > 0 ? oneOffTotal : null,
      totalMonthly: monthlyTotal > 0 ? monthlyTotal : null,
    },
  }
}
