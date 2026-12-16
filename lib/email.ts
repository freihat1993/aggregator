import { emailDefaults, readEmailSettings, type EmailSettings } from './email-settings'
import { Resend } from 'resend'
import { cycleLabel } from './pricing'

// Lazy — not instantiated at module load so build doesn't fail without RESEND_API_KEY
const getResend = () => new Resend(process.env.RESEND_API_KEY)

const FROM_EMAIL = process.env.FROM_EMAIL ?? 'noreply@holding-company.example'

// Every value that reaches the HTML body must go through esc() — it is all client-supplied.
const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  )

interface QuoteEmailData {
  quoteId: string
  clientName: string
  clientEmail: string
  clientCompany?: string | null
  phone?: string | null
  billingCycle?: string | null
  totalOneOff?: number | null
  totalMonthly?: number | null
  notes?: string | null
  bundleName?: string
  items?: Array<{ label: string; price: number; type: string }>
  websiteName?: string
}

export async function sendQuoteNotification(data: QuoteEmailData, settings = emailDefaults()) {
  const oneLine = (v: string) => v.replace(/[\r\n\t]+/g, ' ').slice(0, 100)
  const subject = `${settings.adminSubject} from ${oneLine(data.clientName)}${data.clientCompany ? ` (${oneLine(data.clientCompany)})` : ''}`

  const itemsHtml = data.items?.length
    ? `<table style="width:100%;border-collapse:collapse;margin:16px 0">
        <thead>
          <tr style="background:#f3f4f6">
            <th style="text-align:left;padding:8px 12px;border:1px solid #e5e7eb">Service</th>
            <th style="text-align:right;padding:8px 12px;border:1px solid #e5e7eb">Price</th>
            <th style="text-align:left;padding:8px 12px;border:1px solid #e5e7eb">Type</th>
          </tr>
        </thead>
        <tbody>
          ${data.items
            .map(
              (item) => `<tr>
            <td style="padding:8px 12px;border:1px solid #e5e7eb">${esc(item.label)}</td>
            <td style="text-align:right;padding:8px 12px;border:1px solid #e5e7eb">${item.price === 0 ? 'TBD' : `${esc(item.price)} JOD`}</td>
            <td style="padding:8px 12px;border:1px solid #e5e7eb">${esc(item.type)}</td>
          </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    : ''

  const totalsHtml = [
    data.totalOneOff ? `<p><strong>One-off total:</strong> ${esc(data.totalOneOff)} JOD</p>` : '',
    data.totalMonthly
      ? `<p><strong>Monthly total:</strong> ${esc(data.totalMonthly)} JOD/mo${data.billingCycle === 'annual' ? ' (billed annually)' : ''}</p>`
      : '',
  ]
    .filter(Boolean)
    .join('')

  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
      <h2 style="color:#4EC3C9">New quote request — Aggregator</h2>
      <p><strong>Quote ID:</strong> ${esc(data.quoteId)}</p>
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0"/>
      <h3>Client Details</h3>
      <p><strong>Name:</strong> ${esc(data.clientName)}</p>
      <p><strong>Email:</strong> <a href="mailto:${esc(data.clientEmail)}">${esc(data.clientEmail)}</a></p>
      ${data.clientCompany ? `<p><strong>Company:</strong> ${esc(data.clientCompany)}</p>` : ''}
      ${data.phone ? `<p><strong>Phone:</strong> ${esc(data.phone)}</p>` : ''}
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0"/>
      <h3>Quote Details</h3>
      ${data.websiteName ? `<p><strong>Website:</strong> ${esc(data.websiteName)}</p>` : ''}
      ${data.bundleName ? `<p><strong>Bundle:</strong> ${esc(data.bundleName)}</p>` : ''}
      ${data.billingCycle ? `<p><strong>Billing Cycle:</strong> ${esc(cycleLabel(data.billingCycle))}</p>` : ''}
      ${itemsHtml}
      ${totalsHtml}
      ${data.notes ? `<hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0"/><h3>Notes</h3><p style="white-space:pre-wrap">${esc(data.notes)}</p>` : ''}
    </div>
  `

  const { error } = await getResend().emails.send({
    from: FROM_EMAIL,
    to: settings.adminEmail,
    replyTo: data.clientEmail,
    subject,
    html,
  })
  if (error) throw new Error('Admin notification was declined')
}

// Customer mail contains only the trusted template and a server-generated ID.
// Never echo free-form customer notes, links or internal details to an unverified address.
export async function sendCustomerThanks(data: QuoteEmailData, settings: EmailSettings) {
  const { error } = await getResend().emails.send({
    from: FROM_EMAIL,
    to: data.clientEmail,
    subject: settings.customerSubject,
    text: settings.customerMessage + '\n\nReference: ' + data.quoteId + '\nHolding Company',
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:24px auto;color:#1b2225">
      <div style="font-weight:bold;letter-spacing:2px;color:#137577">HOLDING COMPANY</div>
      <h2>${esc(settings.customerSubject)}</h2>
      <p style="line-height:1.6">${esc(settings.customerMessage).replace(/\r?\n/g, '<br/>')}</p>
      <p style="border-top:1px solid #ddd;padding-top:16px">Reference: ${esc(data.quoteId)}</p>
      </div>`,
  })
  if (error) throw new Error('Customer confirmation was declined')
}

export async function deliverQuoteEmails(data: QuoteEmailData, settings: EmailSettings) {
  const deliveries = []
  if (settings.adminEnabled) deliveries.push(sendQuoteNotification(data, settings))
  if (settings.customerEnabled) deliveries.push(sendCustomerThanks(data, settings))
  const results = await Promise.allSettled(deliveries)
  if (results.some(result => result.status === 'rejected')) throw new Error('Email delivery incomplete')
}

export async function sendQuoteEmails(data: QuoteEmailData) {
  let settings: EmailSettings
  try {
    settings = await readEmailSettings()
  } catch {
    // During a migration keep the existing admin alert, without enabling customer mail by mistake.
    console.error('[Email] Settings unavailable. Using the original admin notification for quote', data.quoteId)
    return sendQuoteNotification(data)
  }
  await deliverQuoteEmails(data, settings)
}
