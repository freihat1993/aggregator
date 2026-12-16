import { describe, expect, it } from 'vitest'
import {
  annualLinePrices,
  bundleCycles,
  bundleTotals,
  cartTotals,
  cycleLabel,
  modelsForService,
  quoteLine,
  type BillingCycle,
  type BundleForPricing,
} from '@/lib/pricing'

// Pricing rows as seeded in prisma/seed.ts
const p = (fields: Partial<NonNullable<BundleForPricing['pricing']>>) => ({
  bundlePrice: null,
  annualMonthly: null,
  annualSavingsPerMonth: null,
  oneOffPrice: null,
  monthlyPrice: null,
  ...fields,
})
const BUNDLES: Record<string, BundleForPricing> = {
  'Brand Launch': { cycles: ['one-off'], pricing: p({ bundlePrice: 3300, oneOffPrice: 3300 }) },
  'Digital Starter': { cycles: ['monthly', 'annual'], pricing: p({ bundlePrice: 850, annualMonthly: 765, annualSavingsPerMonth: 85 }) },
  Growth: { cycles: ['monthly', 'annual'], pricing: p({ bundlePrice: 3900, annualMonthly: 3510, annualSavingsPerMonth: 390 }) },
  'Full Creative Production': { cycles: ['monthly', 'annual'], pricing: p({ oneOffPrice: 4050, monthlyPrice: 900, annualMonthly: 810, annualSavingsPerMonth: 90 }) },
  'E-Commerce Launch': { cycles: ['monthly', 'annual'], pricing: p({ oneOffPrice: 21000, monthlyPrice: 1360, annualMonthly: 1224, annualSavingsPerMonth: 136 }) },
  'Corporate Visibility': { cycles: ['monthly', 'annual'], pricing: p({ bundlePrice: 2950, annualMonthly: 2655, annualSavingsPerMonth: 295 }) },
}

describe('bundleTotals — matches the audit §4.3 checkout table', () => {
  const table: Array<[string, BillingCycle, number | null, number | null]> = [
    ['Brand Launch', 'one-off', 3300, null],
    ['Digital Starter', 'monthly', null, 850],
    ['Digital Starter', 'annual', null, 765],
    ['Growth', 'monthly', null, 3900],
    ['Growth', 'annual', null, 3510],
    ['Full Creative Production', 'monthly', 4050, 900],
    ['Full Creative Production', 'annual', 4050, 810],
    ['E-Commerce Launch', 'monthly', 21000, 1360],
    ['E-Commerce Launch', 'annual', 21000, 1224],
    ['Corporate Visibility', 'monthly', null, 2950],
    ['Corporate Visibility', 'annual', null, 2655],
  ]

  it.each(table)('%s / %s -> one-off %s, monthly %s', (name, cycle, oneOff, monthly) => {
    const { quote } = bundleTotals(BUNDLES[name], cycle)
    expect(quote.totalOneOff).toBe(oneOff)
    expect(quote.totalMonthly).toBe(monthly)
  })

  it('annual mode reports savings and the yearly total', () => {
    const t = bundleTotals(BUNDLES['Digital Starter'], 'annual')
    expect(t.savingsPerMonth).toBe(85)
    expect(t.annualTotal).toBe(765 * 12)
  })

  it('offers the same cycles as the checkout buttons', () => {
    expect(bundleCycles(BUNDLES['Brand Launch'])).toEqual(['one-off'])
    expect(bundleCycles(BUNDLES['Digital Starter'])).toEqual(['monthly', 'annual'])
    // a one-off price makes the one-off option available too
    expect(bundleCycles(BUNDLES['E-Commerce Launch'])).toEqual(['monthly', 'annual', 'one-off'])
  })
})

describe('custom builder lines', () => {
  const tier = {
    id: 't1',
    label: 'Premium',
    pricing: [
      { model: 'monthly', price: 500 },
      { model: 'one-off', price: 4000 },
      { model: 'managed-monthly', price: 350 },
      { model: 'managed-annual', price: 300 },
      { model: 'hourly', price: 60 },
    ],
  }

  it('prices each service type the way the builder did', () => {
    expect(quoteLine({ name: 'SEO', pricingType: 'monthly' }, tier, 'monthly')).toMatchObject({ label: 'SEO — Premium', type: 'monthly', price: 500 })
    expect(quoteLine({ name: 'Branding', pricingType: 'one-off' }, tier, 'one-off')).toMatchObject({ type: 'one-off', price: 4000 })
    expect(quoteLine({ name: 'Website', pricingType: 'both' }, tier, 'managed-annual')).toMatchObject({ type: 'monthly', price: 300, model: 'managed-annual' })
    // consulting is quoted at scoping, never summed
    expect(quoteLine({ name: 'Consulting', pricingType: 'hourly' }, tier, 'hourly')).toMatchObject({ label: 'Premium', tierLabel: 'Consulting', type: 'hourly', price: 0 })
  })

  it('refuses a model the service does not offer', () => {
    expect(quoteLine({ name: 'SEO', pricingType: 'monthly' }, tier, 'one-off')).toBeNull()
    expect(quoteLine({ name: 'Website', pricingType: 'both' }, tier, 'monthly')).toBeNull()
    expect(modelsForService('both')).toEqual(['one-off', 'managed-monthly', 'managed-annual'])
  })

  it('a tier without a price for the model is priced at 0 (TBD)', () => {
    expect(quoteLine({ name: 'X', pricingType: 'monthly' }, { id: 't2', label: 'Basic', pricing: [] }, 'monthly')?.price).toBe(0)
  })

  it('totals one-off and monthly separately, rounded to fils, and derives the cycle', () => {
    const t = cartTotals([
      { type: 'monthly', price: 0.1 },
      { type: 'monthly', price: 0.2 },
      { type: 'one-off', price: 1000 },
      { type: 'hourly', price: 0 },
    ])
    expect(t.monthlyTotal).toBe(0.3)
    expect(t.oneOffTotal).toBe(1000)
    expect(t.billingCycle).toBe('monthly')
    expect(cartTotals([{ type: 'one-off', price: 5 }]).billingCycle).toBe('one-off')
    expect(cartTotals([]).quote).toEqual({ totalOneOff: null, totalMonthly: null })
  })
})

describe('annualLinePrices (B-07)', () => {
  const sum = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100

  it('Digital Starter: annual lines add up to 765, not 827', () => {
    const lines = annualLinePrices([18.89, 350, 300, 250], 765)
    expect(sum(lines)).toBe(765)
    expect(lines[1]).toBe(291.38) // 350 / 918.89 of 765
  })

  it('Growth: annual lines add up to 3,510, not 3,813.75', () => {
    expect(sum(annualLinePrices([2700, 487.5, 475, 550, 25], 3510))).toBe(3510)
  })

  it('keeps proportions and never returns more lines than it was given', () => {
    const lines = annualLinePrices([100, 300], 200)
    expect(lines).toEqual([50, 150])
    expect(annualLinePrices([], 100)).toEqual([])
    expect(annualLinePrices([0, 0], 100)).toEqual([0, 0])
  })
})

describe('cycleLabel (B-05)', () => {
  it('maps keys to labels and passes old label values through', () => {
    expect(cycleLabel('annual')).toBe('Annual (billed yearly)')
    expect(cycleLabel('one-off')).toBe('One-Time')
    expect(cycleLabel('Monthly')).toBe('Monthly')
    expect(cycleLabel(null)).toBeNull()
  })
})
