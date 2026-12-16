import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db } from '@/lib/db'
import { defaultFields, type CrmForm, type CrmView } from './contract'
import type { PerfexConfig } from './perfex'

export class SettingsError extends Error {}

const id = z.number().int().positive().max(2_000_000_000).nullable()
const field = z.string().trim().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/)
const schema = z.strictObject({
  enabled: z.boolean(),
  endpoint: z.string().trim().max(512),
  auth: z.enum(['authtoken', 'Bearer', 'X-API-Key']),
  timeoutSeconds: z.number().int().min(1).max(15),
  statusId: id, assignedId: id, defaultSourceId: id,
  fields: z.strictObject({
    name: field, email: field, phone: field, company: field,
    source: field, status: field, assigned: field, description: field,
  }),
})
export const changes = z.strictObject({
  revision: z.string().max(64).nullable(),
  settings: schema,
  token: z.string().trim().max(4096).regex(/^[!-~]*$/).default(''),
})

function serverEndpoint() {
  const base = process.env.CRM_API_URL?.trim().replace(/\/+$/, '')
  if (!base) return ''
  try {
    const u = new URL(base)
    if (!u.username && !u.password && !u.search && !u.hash && /^https?:$/.test(u.protocol)) {
      return u.origin + u.pathname.replace(/\/+$/, '') + '/leads'
    }
  } catch { /* never expose a malformed URL in the admin form */ }
  return ''
}

// Only the operator can approve new CRM hosts. Never forward a saved token
// to a different path, even on another approved server.
export function allowedOrigins() {
  const origins = new Set<string>()
  const endpoint = serverEndpoint()
  if (endpoint) origins.add(new URL(endpoint).origin)
  for (const entry of (process.env.CRM_ALLOWED_ORIGINS ?? '').split(',')) {
    if (!entry.trim()) continue
    try {
      const url = new URL(entry.trim())
      if (url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash)
        origins.add(url.origin)
    } catch { /* ignore malformed entries */ }
  }
  return [...origins]
}

function validate(settings: CrmForm) {
  let url: URL
  try { url = new URL(settings.endpoint) } catch { throw new SettingsError('Enter the full leads API address.') }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (!allowedOrigins().includes(url.origin) ||
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.href !== settings.endpoint || url.username || url.password || url.search || url.hash ||
      !/^\/[A-Za-z0-9_./~-]+$/.test(url.pathname)) {
    throw new SettingsError('Use an approved CRM address with a path and no credentials, query or fragment.')
  }
  const names = Object.values(settings.fields)
  if (new Set(names).size !== names.length) throw new SettingsError('Each CRM field needs a different name.')
  if (!settings.statusId || !settings.assignedId) throw new SettingsError('Enter the status and staff IDs.')
}

function encryptionKey() {
  const secret = process.env.CRM_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET
  if (!secret) throw new SettingsError('Configure a server encryption key before saving a token.')
  return Buffer.from(hkdfSync('sha256', secret, '', 'crm-api-token-v1', 32))
}

function seal(token: string, endpoint: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  cipher.setAAD(Buffer.from(endpoint))
  const data = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
}

function unseal(value: string, endpoint: string) {
  try {
    const bytes = Buffer.from(value, 'base64')
    const cipher = createDecipheriv('aes-256-gcm', encryptionKey(), bytes.subarray(0, 12))
    cipher.setAAD(Buffer.from(endpoint))
    cipher.setAuthTag(bytes.subarray(12, 28))
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8')
  } catch { throw new SettingsError('Re-enter the CRM token. The saved token could not be opened.') }
}

function defaults(): CrmForm {
  const num = (s?: string) => s && /^\d{1,9}$/.test(s.trim()) ? Number(s) || null : null
  return {
    enabled: process.env.CRM_PROVIDER === 'perfex',
    endpoint: serverEndpoint() || 'https://crm.example.com/api/leads',
    auth: 'authtoken', timeoutSeconds: 8,
    statusId: num(process.env.CRM_LEAD_STATUS_ID),
    assignedId: num(process.env.CRM_LEAD_ASSIGNED_ID),
    defaultSourceId: num(process.env.CRM_DEFAULT_SOURCE_ID),
    fields: defaultFields,
  }
}

export function getOverride() {
  return db.crmSettings.findUnique({ where: { id: 1 } })
}
type Override = Awaited<ReturnType<typeof getOverride>>

function serverToken(endpoint: string) {
  return endpoint === serverEndpoint() ? process.env.CRM_API_TOKEN?.trim() : undefined
}

export function view(row: Override): CrmView {
  const settings = row ? schema.parse(row.settings) : defaults()
  return {
    settings, revision: row?.revision ?? null,
    tokenSource: row?.encryptedToken ? 'admin' : serverToken(settings.endpoint) ? 'server' : 'none',
    updatedAt: row?.updatedAt.toISOString() ?? null, origins: allowedOrigins(),
  }
}

export function configFor(settings: CrmForm, encryptedToken: string | null): PerfexConfig {
  validate(settings)
  const token = encryptedToken ? unseal(encryptedToken, settings.endpoint) : serverToken(settings.endpoint)
  if (!token) throw new SettingsError('Enter a token for this endpoint. A saved token stays tied to its original address.')
  return { ...settings, token, statusId: settings.statusId!, assignedId: settings.assignedId! }
}

export function prepare(row: Override, input: z.output<typeof changes>) {
  const { settings, token } = input
  const same = view(row).settings.endpoint === settings.endpoint
  if (!same && !token) throw new SettingsError('Enter a new token when changing the endpoint.')
  const encryptedToken = token ? seal(token, settings.endpoint) : row?.encryptedToken ?? null
  validate(settings)
  if (settings.enabled) configFor(settings, encryptedToken)
  return { settings, encryptedToken, revision: randomUUID() }
}
