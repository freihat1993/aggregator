export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { bundleSchema } from '@/lib/validation/bundle'
import { parseJson } from '@/lib/validation/parse'

export async function GET() {
  const bundles = await db.bundle.findMany({
    where: { active: true },
    orderBy: [{ featured: 'desc' }, { id: 'asc' }],
    include: {
      items: { orderBy: { order: 'asc' } },
      pricing: true,
    },
  })
  return NextResponse.json(bundles)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = await parseJson(req, bundleSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { name, tagline, icon, tag, tagColor, featured, active, cycles, items, pricing } = parsed.data

  const bundle = await db.bundle.create({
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
      pricing: pricing ? { create: pricing } : undefined,
    },
    include: { items: true, pricing: true },
  })

  return NextResponse.json(bundle, { status: 201 })
}
