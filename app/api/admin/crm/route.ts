import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { db } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { changes, configFor, getOverride, prepare, SettingsError, view } from '@/lib/crm/settings'
import { checkEndpoint } from '@/lib/crm/perfex'

export const dynamic = 'force-dynamic'

const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const conflict = () => reply({ error: 'Settings changed since you opened this page. Reload and try again.' }, 409)

async function handle(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return reply({ error: 'Sign in again to manage the CRM.' }, 401)
  if (req.method !== 'GET' && (req.headers.get('sec-fetch-site') === 'cross-site' ||
      req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')) {
    return reply({ error: 'Use the admin settings form.' }, 403)
  }
  try {
    const row = await getOverride()
    if (req.method === 'GET') return reply(view(row))
    const body = await req.json().catch(() => null)
    if (!body || body.revision !== (row?.revision ?? null)) return conflict()
    if (req.method === 'DELETE') {
      if (row) await db.crmSettings.delete({ where: { id: 1, revision: row.revision } })
      return reply(view(null))
    }
    const parsed = changes.safeParse(body)
    if (!parsed.success) return reply({ error: 'Check the IDs, token, timeout and API field names.' }, 400)
    const data = prepare(row, parsed.data)
    if (req.method === 'POST') {
      if (!rateLimit('crm:check:' + session.user?.email, 10, 60_000).ok)
        return reply({ error: 'Wait a minute before checking again.' }, 429)
      return reply(await checkEndpoint(configFor(data.settings, data.encryptedToken)))
    }
    const saved = row
      ? await db.crmSettings.update({ where: { id: 1, revision: row.revision }, data })
      : await db.crmSettings.create({ data: { id: 1, ...data } })
    return reply(view(saved))
  } catch (error) {
    if (error instanceof SettingsError) return reply({ error: error.message }, 400)
    if (error && typeof error === 'object' && 'code' in error &&
        (error.code === 'P2002' || error.code === 'P2025')) return conflict()
    return reply({ error: 'CRM settings are unavailable. Check the database migration.' }, 503)
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE }
