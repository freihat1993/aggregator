export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUsableId } from '@/lib/validation/text'
import { isNotFound } from '@/lib/db-errors'
import { parseJson } from '@/lib/validation/parse'
import { quoteStatusSchema } from '@/lib/validation/quote'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const quote = await db.quote.findUnique({ where: { id: id } })
  if (!quote) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(quote)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getServerSession(authOptions)
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!isUsableId(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const parsed = await parseJson(req, quoteStatusSchema)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  try {
    const quote = await db.quote.update({
      where: { id },
      data: { status: parsed.data.status },
    })
    return NextResponse.json(quote)
  } catch (err) {
    if (isNotFound(err)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    throw err
  }
}
