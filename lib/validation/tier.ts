import { z } from 'zod'
import { PRICING_MODELS } from '../pricing'

const optionalAmount = z
  .number()
  .finite()
  .min(0)
  .max(10_000_000)
  .nullish()
  .transform((v) => v ?? null)

export const tierSchema = z.object({
  label: z.string().trim().min(1, 'Tier label is required').max(100),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).max(10_000).default(0),
  combinedValue: optionalAmount,
  saves: optionalAmount,
  commitment: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((v) => v || null),
  pricing: z
    .array(
      z.object({
        model: z.enum(PRICING_MODELS),
        price: z.number().finite().min(0).max(10_000_000),
      })
    )
    .max(PRICING_MODELS.length)
    .refine((rows) => new Set(rows.map((r) => r.model)).size === rows.length, {
      message: 'Each pricing model can only appear once per tier',
    })
    .default([]),
  features: z
    .array(z.object({ text: z.string().trim().max(300) }))
    .max(50)
    .default([])
    // Blank feature rows left in the editor are dropped rather than rejected
    .transform((rows) => rows.filter((r) => r.text.length > 0)),
})

export type TierInput = z.infer<typeof tierSchema>

// Shape returned to the editor after a save — matches the service GET include.
export const tierInclude = {
  pricing: true,
  features: { orderBy: { order: 'asc' as const } },
}

export function tierData(input: TierInput) {
  return {
    label: input.label,
    featured: input.featured,
    order: input.order,
    combinedValue: input.combinedValue,
    saves: input.saves,
    commitment: input.commitment,
    pricing: { create: input.pricing.map((p) => ({ model: p.model, price: p.price })) },
    features: { create: input.features.map((f, i) => ({ text: f.text, order: i })) },
  }
}
