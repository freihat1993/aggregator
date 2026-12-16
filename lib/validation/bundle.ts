import { z } from 'zod'

const price = z.number().finite().min(0).max(10_000_000)
const optionalPrice = price.nullish().transform((v) => v ?? null)

export const bundleItemSchema = z.object({
  label: z.string().trim().min(1, 'Every item needs a label').max(200),
  price,
  type: z.string().trim().min(1).max(40),
  order: z.number().int().min(0).optional(),
})

export const bundlePricingSchema = z.object({
  bundlePrice: optionalPrice,
  originalPrice: optionalPrice,
  annualMonthly: optionalPrice,
  annualSavingsPerMonth: optionalPrice,
  oneOffPrice: optionalPrice,
  monthlyPrice: optionalPrice,
  savings: optionalPrice,
  commitment: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((v) => v || null),
})

export const bundleSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  tagline: z.string().trim().min(1, 'Tagline is required').max(500),
  icon: z.string().trim().max(50),
  tag: z.string().trim().max(50),
  tagColor: z.string().trim().max(50),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  cycles: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  items: z.array(bundleItemSchema).max(100).default([]),
  pricing: bundlePricingSchema.nullish(),
})

export type BundleInput = z.infer<typeof bundleSchema>

// PATCH /api/bundles/:id — the list-page toggles and quick rename
export const bundlePatchSchema = z
  .object({
    featured: z.boolean(),
    active: z.boolean(),
    name: z.string().trim().min(1).max(200),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })
