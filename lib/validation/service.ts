import { z } from 'zod'
import { tierSchema } from './tier'

export const PRICING_TYPES = ['monthly', 'one-off', 'both', 'hourly'] as const
export const SERVICE_TYPES = ['individual', 'combined'] as const

export const serviceSchema = z.object({
  categoryId: z.string().trim().min(1, 'Category is required').max(64),
  name: z.string().trim().min(1, 'Name is required').max(200),
  description: z.string().trim().max(2000).default(''),
  pricingType: z.enum(PRICING_TYPES),
  serviceType: z.enum(SERVICE_TYPES).default('individual'),
  active: z.boolean().default(true),
  order: z.number().int().min(0).max(10_000).default(0),
})

// Creating a service may also seed its first tiers
export const newServiceSchema = serviceSchema.extend({
  tiers: z.array(tierSchema).max(20).default([]),
})
