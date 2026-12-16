export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isNotFound, isUniqueViolation } from '@/lib/db-errors'
import { parseJson } from '@/lib/validation/parse'
import { isUsableId } from '@/lib/validation/text'
import { websitePatchSchema, websiteSchema } from '@/lib/validation/website'
import { SLUG_TAKEN, slugTaken, unknownAssignment } from '@/lib/websites'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const website = await db.website.findUnique({
    where: { id },
    include: { services: { select: { id: true } }, bundles: { select: { id: true } } },
  })
  if (!website) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(website)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = await parseJson(req, websiteSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { serviceIds, bundleIds, ...fields } = parsed.data

  if (await slugTaken(fields.slug, id)) return NextResponse.json({ error: SLUG_TAKEN }, { status: 409 })
  const unknown = await unknownAssignment(serviceIds, bundleIds)
  if (unknown) return NextResponse.json({ error: unknown }, { status: 400 })

  try {
    const website = await db.website.update({
      where: { id },
      data: {
        ...fields,
        services: { set: serviceIds.map((serviceId) => ({ id: serviceId })) },
        bundles: { set: bundleIds.map((bundleId) => ({ id: bundleId })) },
      },
    })
    return NextResponse.json(website)
  } catch (err) {
    if (isNotFound(err)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (isUniqueViolation(err)) return NextResponse.json({ error: SLUG_TAKEN }, { status: 409 })
    throw err
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = await parseJson(req, websitePatchSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  try {
    const website = await db.website.update({ where: { id }, data: parsed.data })
    return NextResponse.json(website)
  } catch (err) {
    if (isNotFound(err)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    throw err
  }
}
