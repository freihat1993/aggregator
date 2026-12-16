export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { isNotFound } from '@/lib/db-errors'
import { parseJson } from '@/lib/validation/parse'
import { serviceSchema } from '@/lib/validation/service'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const service = await db.service.findUnique({
    where: { id: id },
    include: {
      category: true,
      tiers: {
        orderBy: { order: 'asc' },
        include: {
          pricing: true,
          features: { orderBy: { order: 'asc' } },
        },
      },
    },
  })
  // Same rule as bundles: inactive services are visible to admins only
  const hidden = !service?.active || !service.category.active
  if (!service || (hidden && !(await getServerSession(authOptions)))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(service)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = await parseJson(req, serviceSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { categoryId, name, description, pricingType, serviceType, active, order } = parsed.data

  const [existing, category] = await Promise.all([
    db.service.findUnique({ where: { id }, select: { id: true } }),
    db.category.findUnique({ where: { id: categoryId }, select: { id: true } }),
  ])
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!category) return NextResponse.json({ error: 'Unknown category' }, { status: 400 })

  const service = await db.service.update({
    where: { id },
    data: { categoryId, name, description, pricingType, serviceType, active, order },
    include: {
      tiers: {
        orderBy: { order: 'asc' },
        include: { pricing: true, features: { orderBy: { order: 'asc' } } },
      },
    },
  })

  return NextResponse.json(service)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  try {
    await db.service.update({ where: { id }, data: { active: false } })
  } catch (err) {
    if (isNotFound(err)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    throw err
  }
  return NextResponse.json({ success: true })
}
