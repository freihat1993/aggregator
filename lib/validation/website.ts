import { z } from 'zod'

// The part of the link after ?site= — also what the public pages accept
export const WEBSITE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const WEBSITE_SLUG_MAX = 60

const ids = z
  .array(z.string().trim().min(1).max(64))
  .max(1000)
  .default([])
  .transform((v) => [...new Set(v)])

export const websiteSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  slug: z
    .string()
    .trim()
    .max(WEBSITE_SLUG_MAX)
    .regex(WEBSITE_SLUG, 'Link name can only use lowercase letters, numbers and hyphens'),
  url: z
    .string()
    .trim()
    .max(300)
    .regex(/^(https?:\/\/\S+)?$/i, 'Website address must start with http:// or https://')
    .nullish()
    .transform((v) => v || null),
  // The CRM's own ID for this website's lead source (CRM: Setup → Leads → Sources)
  crmSourceId: z
    .number()
    .int('CRM source ID must be a whole number')
    .min(1, 'CRM source ID must be 1 or more')
    .max(2_000_000_000)
    .nullish()
    .transform((v) => v ?? null),
  showAll: z.boolean().default(false),
  active: z.boolean().default(true),
  serviceIds: ids,
  bundleIds: ids,
})

export type WebsiteInput = z.infer<typeof websiteSchema>

// PATCH /api/websites/:id — the list-page toggle
export const websitePatchSchema = z.object({ active: z.boolean() }).strict()
