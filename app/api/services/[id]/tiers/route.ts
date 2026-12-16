export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { parseJson } from '@/lib/validation/parse'
import { tierData, tierInclude, tierSchema } from '@/lib/validation/tier'

// Create a tier (with its pricing rows and features) under a service
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = await parseJson(req, tierSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const service = await db.service.findUnique({ where: { id }, select: { id: true } })
  if (!service) return NextResponse.json({ error: 'Service not found' }, { status: 404 })

  const tier = await db.tier.create({
    data: { serviceId: id, ...tierData(parsed.data) },
    include: tierInclude,
  })

  return NextResponse.json(tier, { status: 201 })
}
