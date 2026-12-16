export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUniqueViolation } from '@/lib/db-errors'
import { parseJson } from '@/lib/validation/parse'
import { websiteSchema } from '@/lib/validation/website'
import { SLUG_TAKEN, slugTaken, unknownAssignment } from '@/lib/websites'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const websites = await db.website.findMany({
    orderBy: { name: 'asc' },
    include: { services: { select: { id: true } }, bundles: { select: { id: true } } },
  })
  return NextResponse.json(websites)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = await parseJson(req, websiteSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const { serviceIds, bundleIds, ...fields } = parsed.data

  if (await slugTaken(fields.slug)) return NextResponse.json({ error: SLUG_TAKEN }, { status: 409 })
  const unknown = await unknownAssignment(serviceIds, bundleIds)
  if (unknown) return NextResponse.json({ error: unknown }, { status: 400 })

  try {
    const website = await db.website.create({
      data: {
        ...fields,
        services: { connect: serviceIds.map((id) => ({ id })) },
        bundles: { connect: bundleIds.map((id) => ({ id })) },
      },
    })
    return NextResponse.json(website, { status: 201 })
  } catch (err) {
    if (isUniqueViolation(err)) return NextResponse.json({ error: SLUG_TAKEN }, { status: 409 })
    throw err
  }
}
