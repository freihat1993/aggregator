import { z } from 'zod'
import { BILLING_CYCLES, PRICING_MODELS } from '../pricing'

// Optional text field: trims, treats '' / null as absent, enforces a max length.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : undefined))

// The browser only says *what* was chosen; every price and total is looked up
// and computed on the server (audit S-04). Any price/total fields a client
// sends are stripped by zod and never read.
export const quoteItemSchema = z.object({
  tierId: z.string().trim().min(1).max(64),
  model: z.enum(PRICING_MODELS),
})

export const quoteRequestSchema = z
  .object({
    clientName: z.string().trim().min(1, 'Name is required').max(120),
    clientEmail: z.string().trim().max(254).pipe(z.email('A valid email is required')),
    clientCompany: optionalText(160),
    phone: optionalText(40),
    notes: optionalText(5000),
    bundleId: optionalText(64),
    billingCycle: z.enum(BILLING_CYCLES).nullish(),
    customItems: z.array(quoteItemSchema).max(50).nullish(),
    // Link name of the website the customer came from (`website` below is the honeypot)
    site: optionalText(60),
    // Honeypot — hidden in the form, so any value means a bot filled it in.
    website: z.string().max(500).nullish(),
  })
  .refine((q) => !(q.bundleId && q.customItems?.length), {
    message: 'Send either a bundle or custom items, not both',
    path: ['customItems'],
  })

export type QuoteRequest = z.infer<typeof quoteRequestSchema>

export const QUOTE_STATUSES = ['new', 'contacted', 'proposal_sent', 'closed'] as const

export const quoteStatusSchema = z.object({ status: z.enum(QUOTE_STATUSES) })

// Non-numbers fall back to the default; numbers are clamped into range
const clampedInt = (min: number, max: number, fallback: number) =>
  z.coerce
    .number()
    .catch(fallback)
    .transform((n) => Math.min(max, Math.max(min, Math.trunc(n))))

// GET /api/quotes query string — bad values never reach the database as NaN,
// negative or unbounded numbers
export const quoteListQuerySchema = z.object({
  status: z.enum(QUOTE_STATUSES).optional().catch(undefined),
  page: clampedInt(1, 100_000, 1),
  limit: clampedInt(1, 100, 20),
})
