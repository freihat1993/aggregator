export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { parseJson } from '@/lib/validation/parse'
import { tierData, tierInclude, tierSchema } from '@/lib/validation/tier'

type Ctx = { params: Promise<{ tierId: string }> }

// Replace a tier's fields, pricing rows and features in one transaction
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { tierId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(tierId)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = await parseJson(req, tierSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const existing = await db.tier.findUnique({ where: { id: tierId }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: 'Tier not found' }, { status: 404 })

  const tier = await db.$transaction(async (tx) => {
    await tx.tierPricing.deleteMany({ where: { tierId } })
    await tx.tierFeature.deleteMany({ where: { tierId } })
    return tx.tier.update({
      where: { id: tierId },
      data: tierData(parsed.data),
      include: tierInclude,
    })
  })

  return NextResponse.json(tier)
}

// Delete a tier. Quotes and bundle items keep their own copies of labels and
// prices, so nothing else references a tier row.
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { tierId } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(tierId)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const existing = await db.tier.findUnique({ where: { id: tierId }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: 'Tier not found' }, { status: 404 })

  await db.$transaction([
    db.tierPricing.deleteMany({ where: { tierId } }),
    db.tierFeature.deleteMany({ where: { tierId } }),
    db.tier.delete({ where: { id: tierId } }),
  ])

  return NextResponse.json({ success: true })
}
