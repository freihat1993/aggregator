import { z } from 'zod'
import { db } from '@/lib/db'

const subject = z.string().trim().min(1).max(150).regex(/^[^\r\n\0]+$/)
export const emailSchema = z.strictObject({
  adminEnabled: z.boolean(),
  adminEmail: z.string().trim().max(254).email(),
  adminSubject: subject,
  customerEnabled: z.boolean(),
  customerSubject: subject,
  customerMessage: z.string().trim().min(1).max(1500).regex(/^[^\0]+$/),
})
export type EmailSettings = z.infer<typeof emailSchema>

export function emailDefaults(): EmailSettings {
  return {
    adminEnabled: true,
    adminEmail: process.env.ADMIN_EMAIL || 'hello@holding-company.example',
    adminSubject: 'New quote request',
    customerEnabled: true,
    customerSubject: 'Thank you for your quote request',
    customerMessage: 'We received your request through Aggregator. Our team will review your selection and get in touch shortly.',
  }
}

export async function readEmailSettings(): Promise<EmailSettings> {
  const row = await db.emailSettings.findUnique({ where: { id: 1 } })
  if (!row) return emailDefaults()
  const { adminEnabled, adminEmail, adminSubject, customerEnabled, customerSubject, customerMessage } = row
  return { adminEnabled, adminEmail, adminSubject, customerEnabled, customerSubject, customerMessage }
}
