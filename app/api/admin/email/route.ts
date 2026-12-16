import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { emailSchema } from '@/lib/email-settings'

export async function PUT(req: Request) {
  if (!await getServerSession(authOptions)) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 })
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json' || req.headers.get('sec-fetch-site') === 'cross-site')
    return NextResponse.json({ error: 'Use the email form.' }, { status: 403 })
  const result = emailSchema.safeParse(await req.json().catch(() => null))
  if (!result.success) return NextResponse.json({ error: 'Check the inbox address, subjects and message.' }, { status: 400 })
  try {
    await db.emailSettings.upsert({ where: { id: 1 }, create: { ...result.data, id: 1 }, update: result.data })
    return NextResponse.json(result.data)
  } catch {
    return NextResponse.json({ error: 'Unable to save email settings. Please try again.' }, { status: 503 })
  }
}
