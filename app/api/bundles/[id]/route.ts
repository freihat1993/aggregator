export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { isNotFound } from '@/lib/db-errors'
import { bundlePatchSchema, bundleSchema } from '@/lib/validation/bundle'
import { parseJson } from '@/lib/validation/parse'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const bundle = await db.bundle.findUnique({
    where: { id },
    include: { items: { orderBy: { order: 'asc' } }, pricing: true },
  })
  // Deactivated bundles are visible to admins only (audit S-10)
  if (!bundle || (!bundle.active && !(await getServerSession(authOptions)))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(bundle)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Validate everything before touching the DB
  const parsed = await parseJson(req, bundleSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { name, tagline, icon, tag, tagColor, featured, active, cycles, items, pricing } = parsed.data

  const exists = await db.bundle.findUnique({ where: { id }, select: { id: true } })
  if (!exists) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Replace items and update the bundle atomically — if the update fails the old
  // items are kept instead of being wiped.
  const bundle = await db.$transaction(async (tx) => {
    await tx.bundleItem.deleteMany({ where: { bundleId: id } })

    return tx.bundle.update({
      where: { id },
      data: {
        name,
        tagline,
        icon,
        tag,
        tagColor,
        featured,
        active,
        cycles,
        items: {
          create: items.map((item, i) => ({
            label: item.label,
            price: item.price,
            type: item.type,
            order: item.order ?? i,
          })),
        },
        pricing: pricing ? { upsert: { create: pricing, update: pricing } } : undefined,
      },
      include: { items: true, pricing: true },
    })
  })

  return NextResponse.json(bundle)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Partial update — only the provided fields change
  const parsed = await parseJson(req, bundlePatchSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  try {
    const bundle = await db.bundle.update({ where: { id }, data: parsed.data })
    return NextResponse.json(bundle)
  } catch (err) {
    if (isNotFound(err)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    throw err
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  try {
    await db.bundle.update({ where: { id }, data: { active: false } })
  } catch (err) {
    if (isNotFound(err)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    throw err
  }
  return NextResponse.json({ success: true })
}
