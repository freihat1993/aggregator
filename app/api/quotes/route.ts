export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { sendQuoteEmails } from '@/lib/email'
import { getCrm } from '@/lib/crm'
import { quoteListQuerySchema, quoteRequestSchema } from '@/lib/validation/quote'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { priceBundleQuote, priceCustomQuote } from '@/lib/quote-pricing'
import { readCappedText } from '@/lib/request'
import { containsUnstorableText, UNSTORABLE_TEXT_ERROR } from '@/lib/validation/text'
import { findWebsite, websiteOffers } from '@/lib/websites'

// Public endpoint: every field is untrusted. Keep these limits in step with lib/validation/quote.ts.
const MAX_BODY_BYTES = 64 * 1024
const IP_LIMIT = { count: 5, windowMs: 10 * 60 * 1000 } // 5 quotes / 10 min per IP
const EMAIL_LIMIT = { count: 5, windowMs: 24 * 60 * 60 * 1000 } // 5 quotes / day per email

export async function POST(req: NextRequest) {
  try {
    const limited = rateLimit(`quote:${clientIp(req)}`, IP_LIMIT.count, IP_LIMIT.windowMs)
    if (!limited.ok) {
      return NextResponse.json(
        { error: 'Too many requests — please try again later' },
        { status: 429, headers: { 'Retry-After': String(limited.retryAfterSec) } }
      )
    }

    // Stops reading as soon as the cap is passed instead of buffering it all first
    const raw = await readCappedText(req, MAX_BODY_BYTES)
    if (raw === null) {
      return NextResponse.json({ error: 'Request too large' }, { status: 413 })
    }

    let json: unknown
    try {
      json = JSON.parse(raw)
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    if (containsUnstorableText(json)) {
      return NextResponse.json({ error: UNSTORABLE_TEXT_ERROR }, { status: 400 })
    }

    const parsed = quoteRequestSchema.safeParse(json)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return NextResponse.json(
        { error: issue?.message ?? 'Invalid request', field: issue?.path.join('.') },
        { status: 400 }
      )
    }

    const { clientName, clientEmail, clientCompany, phone, bundleId, customItems, notes, website } = parsed.data

    // Honeypot filled in → almost certainly a bot. Pretend it worked, store nothing.
    if (website) {
      return NextResponse.json({ success: true })
    }

    const recentFromEmail = await db.quote.count({
      where: {
        clientEmail: { equals: clientEmail, mode: 'insensitive' },
        createdAt: { gte: new Date(Date.now() - EMAIL_LIMIT.windowMs) },
      },
    })
    if (recentFromEmail >= EMAIL_LIMIT.count) {
      return NextResponse.json(
        { error: 'Too many requests for this email — we will be in touch shortly' },
        { status: 429 }
      )
    }

    // Price everything from the database before saving (S-04) — the client only
    // tells us what it picked. Unknown bundles/tiers are rejected here.
    const priced = bundleId
      ? await priceBundleQuote(bundleId, parsed.data.billingCycle)
      : await priceCustomQuote(customItems ?? [])
    if (!priced.ok) {
      return NextResponse.json({ error: priced.error }, { status: 400 })
    }
    const { bundleName, items, billingCycle, totalOneOff, totalMonthly } = priced.quote

    // A quote from a website link may only contain what that website offers
    const site = parsed.data.site ? await findWebsite(parsed.data.site) : null
    if (parsed.data.site && !site) {
      return NextResponse.json({ error: 'This website link is no longer active — please refresh the page' }, { status: 400 })
    }
    if (site && !(await websiteOffers(site, { bundleId, tierIds: (customItems ?? []).map((i) => i.tierId) }))) {
      return NextResponse.json({ error: 'One of the selected services is not available on this website — please refresh the page' }, { status: 400 })
    }

    // Save quote to DB
    const quote = await db.quote.create({
      data: {
        websiteId: site?.id,
        clientName,
        clientEmail,
        clientCompany,
        phone,
        bundleId,
        customItems: priced.quote.customItems ?? undefined,
        billingCycle,
        totalOneOff,
        totalMonthly,
        notes,
      },
    })

    // From here on the quote is saved — email and CRM failures must not turn into
    // an error for the client, or they resubmit and create duplicates.
    try {
      await sendQuoteEmails({
        quoteId: quote.id,
        clientName,
        clientEmail,
        clientCompany,
        phone,
        billingCycle,
        totalOneOff,
        totalMonthly,
        notes,
        bundleName,
        items,
        websiteName: site?.name,
      })
    } catch {
      console.error('[Email] Notification failed for quote', quote.id)
    }

    // CRM: create the lead (and a proposal, for a CRM that supports them)
    try {
      const crm = await getCrm()
      if (!crm) return NextResponse.json({ success: true, quoteId: quote.id })
      const lead = await crm.createLead({
        name: clientName,
        email: clientEmail,
        company: clientCompany ?? undefined,
        phone: phone ?? undefined,
        source: bundleId ? 'bundle-checkout' : 'custom-builder',
        website: site?.name,
        // The lead's source in the CRM is the website the customer came from
        crmSourceId: site?.crmSourceId ?? undefined,
        notes: notes ?? undefined,
        quoteId: quote.id,
        quote: {
          bundleName,
          billingCycle,
          totalOneOff,
          totalMonthly,
          items: items.map((i) => ({ label: i.label, price: i.price })),
        },
      })

      await crm.createProposal?.(lead.id, {
        bundleName,
        totalOneOff: totalOneOff ?? undefined,
        totalMonthly: totalMonthly ?? undefined,
        billingCycle: billingCycle ?? 'monthly',
        items: items.map((i) => ({ label: i.label, price: i.price })),
      })

      // Save CRM lead ID back to quote
      await db.quote.update({
        where: { id: quote.id },
        data: { crmLeadId: lead.id },
      })
    } catch {
      // Never log third-party replies or headers, which can contain credentials or customer data.
      console.error('[CRM] Lead delivery failed for quote', quote.id)
    }

    return NextResponse.json({ success: true, quoteId: quote.id })
  } catch (error) {
    console.error('[POST /api/quotes]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const { status, page, limit } = quoteListQuerySchema.parse(Object.fromEntries(searchParams))

  const where = status ? { status } : {}

  const [quotes, total] = await Promise.all([
    db.quote.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.quote.count({ where }),
  ])

  return NextResponse.json({ quotes, total, page, limit })
}
