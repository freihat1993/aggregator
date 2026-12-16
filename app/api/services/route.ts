export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { parseJson } from '@/lib/validation/parse'
import { newServiceSchema } from '@/lib/validation/service'
import { tierData } from '@/lib/validation/tier'

export async function GET() {
  const categories = await db.category.findMany({
    where: { active: true },
    orderBy: { order: 'asc' },
    include: {
      services: {
        where: { active: true },
        orderBy: { order: 'asc' },
        include: {
          tiers: {
            orderBy: { order: 'asc' },
            include: {
              pricing: true,
              features: { orderBy: { order: 'asc' } },
            },
          },
        },
      },
    },
  })
  return NextResponse.json(categories)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = await parseJson(req, newServiceSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { categoryId, name, description, pricingType, serviceType, active, order, tiers } = parsed.data

  const category = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } })
  if (!category) return NextResponse.json({ error: 'Unknown category' }, { status: 400 })

  const service = await db.service.create({
    data: {
      categoryId,
      name,
      description,
      pricingType,
      serviceType,
      active,
      order,
      tiers: { create: tiers.map(tierData) },
    },
    include: {
      tiers: { include: { pricing: true, features: true } },
    },
  })

  return NextResponse.json(service, { status: 201 })
}
