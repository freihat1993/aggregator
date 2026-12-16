import { defaultFields, type FieldNames } from './contract'
import { cycleLabel } from '../pricing'
import { fmtJOD } from '../utils'
import type { CRMAdapter, CRMQuoteSummary } from './types'

// Perfex CRM adapter — activate with CRM_PROVIDER=perfex.
//
// Talks to the "API" module of Perfex CRM:
//   POST {CRM_API_URL}/leads   header `authtoken`, multipart/form-data
//   reply {"status":true,"message":"Lead add successful.","record_id":<id>}
// The API token only needs the Leads → Create permission. It cannot create
// proposals, so this adapter has no createProposal: the quote is written into the
// lead's description instead.
//
// Settings are read when a lead is created, not when the module loads: Railway
// only injects its runtime variables after the build.
//   CRM_API_URL            e.g. https://crm.example.com/api (https only; http only for localhost)
//   CRM_API_TOKEN          from API → Users Management in the CRM. Never log it.
//   CRM_LEAD_STATUS_ID     the CRM lead status new leads get (Setup → Leads → Statuses)
//   CRM_LEAD_ASSIGNED_ID   the CRM staff member new leads are assigned to
//   CRM_DEFAULT_SOURCE_ID  optional: the lead source for quotes with no website source

const REQUEST_TIMEOUT_MS = 8000

// Keeps one huge quote from becoming a huge lead
const MAX_DESCRIPTION = 9000

const REQUEST_TYPE: Record<string, string> = {
  'bundle-checkout': 'Ready-made bundle',
  'custom-builder': 'Custom bundle',
}

export type PerfexConfig = {
  fields?: FieldNames
  timeoutSeconds?: number
  auth?: 'authtoken' | 'Bearer' | 'X-API-Key'
  endpoint: string
  token: string
  statusId: number
  assignedId: number
  defaultSourceId: number | null
}

const positiveInt = (name: string, raw: string | undefined, required: boolean): number | null => {
  const value = raw?.trim()
  if (!value) {
    if (required) throw new Error(`CRM is not set up: ${name} is missing`)
    return null
  }
  if (!/^\d{1,9}$/.test(value) || Number(value) < 1) {
    throw new Error(`CRM is not set up: ${name} must be a whole number above 0`)
  }
  return Number(value)
}

function readConfig(env: NodeJS.ProcessEnv = process.env): PerfexConfig {
  const url = env.CRM_API_URL?.trim().replace(/\/+$/, '')
  const token = env.CRM_API_TOKEN?.trim()
  if (!url) throw new Error('CRM is not set up: CRM_API_URL is missing')
  if (!token) throw new Error('CRM is not set up: CRM_API_TOKEN is missing')

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('CRM is not set up: CRM_API_URL is not a valid address')
  }
  // The token travels in a header: never send it over plain http (except to this computer)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && local)) {
    throw new Error('CRM is not set up: CRM_API_URL must start with https://')
  }

  return {
    endpoint: `${url}/leads`,
    token,
    statusId: positiveInt('CRM_LEAD_STATUS_ID', env.CRM_LEAD_STATUS_ID, true)!,
    assignedId: positiveInt('CRM_LEAD_ASSIGNED_ID', env.CRM_LEAD_ASSIGNED_ID, true)!,
    defaultSourceId: positiveInt('CRM_DEFAULT_SOURCE_ID', env.CRM_DEFAULT_SOURCE_ID, false),
  }
}

/** The text a salesperson sees on the lead: the customer's notes, then what they picked. */
export function leadDescription(data: {
  notes?: string
  source: string
  website?: string
  quoteId?: string
  quote?: CRMQuoteSummary
}): string {
  const parts: string[] = []
  if (data.notes) parts.push(`Customer notes:\n${data.notes}`)

  const lines = ['Quote request from Aggregator']
  if (data.website) lines.push(`Website: ${data.website}`)
  lines.push(`Request type: ${REQUEST_TYPE[data.source] ?? data.source}`)

  const q = data.quote
  if (q) {
    lines.push(`Package: ${q.bundleName}`)
    const cycle = cycleLabel(q.billingCycle)
    if (cycle) lines.push(`Billing: ${cycle}`)
    if (q.items.length) {
      lines.push('Items:')
      for (const item of q.items) lines.push(`- ${item.label}: ${fmtJOD(item.price)}`)
    }
    // One-off and monthly are never added together
    if (q.totalOneOff) lines.push(`One-off total: ${fmtJOD(q.totalOneOff)}`)
    if (q.totalMonthly) lines.push(`Monthly total: ${fmtJOD(q.totalMonthly)}`)
  }
  if (data.quoteId) lines.push(`Quote ID: ${data.quoteId}`)
  parts.push(lines.join('\n'))

  const text = parts.join('\n\n')
  return text.length > MAX_DESCRIPTION ? `${text.slice(0, MAX_DESCRIPTION - 1)}…` : text
}

// What the CRM says goes into our logs, so keep it short and free of secrets
const safeMessage = (text: unknown, token: string) =>
  String(text ?? '')
    .split(token)
    .join('[token]')
    .replace(/\s+/g, ' ')
    .slice(0, 200)

function headers(config: PerfexConfig): Record<string, string> {
  if (config.auth === 'Bearer') return { Authorization: 'Bearer ' + config.token }
  return { [config.auth ?? 'authtoken']: config.token }
}

const timeout = (config: PerfexConfig) =>
  AbortSignal.timeout(config.timeoutSeconds ? config.timeoutSeconds * 1000 : REQUEST_TIMEOUT_MS)

// A create-only token cannot list leads. OPTIONS sends no customer data and
// never asserts that the token has permission to create a lead.
export async function checkEndpoint(config: PerfexConfig) {
  try {
    const res = await fetch(config.endpoint, {
      method: 'OPTIONS', headers: headers(config), redirect: 'manual',
      cache: 'no-store', signal: timeout(config),
    })
    const body = await res.json().catch(() => null)
    const status = res.status
    if (status === 401 || status === 403 || /token|unauthori[sz]ed|access denied/i.test(String(body?.message ?? ''))) {
      return { status, result: 'rejected', message: 'The CRM reported an authentication problem. Check the header, token and API permissions.' }
    }
    if (status >= 300 && status < 400) {
      return { status, result: 'redirect', message: 'The CRM redirected the request. Use the final HTTPS address.' }
    }
    if (!res.ok || body?.status === false) {
      return { status, result: 'inconclusive', message: 'The server replied but did not accept the read-only check. Check the URL. Lead creation is unverified.' }
    }
    return { status, result: 'reachable', message: 'The endpoint responded. This check cannot verify permission to create leads.' }
  } catch {
    return { result: 'unreachable', message: 'No response. Check the URL, certificate and timeout.' }
  }
}

export function perfex(config: PerfexConfig): CRMAdapter {
  return { async createLead(data) {
    const keys = config.fields ?? defaultFields

    const sourceId = data.crmSourceId ?? config.defaultSourceId
    if (!sourceId) {
      throw new Error(
        data.website
          ? `No CRM source for the website "${data.website}": set its CRM source ID in Admin → Websites, or set CRM_DEFAULT_SOURCE_ID`
          : 'No CRM source for a quote with no website link: set CRM_DEFAULT_SOURCE_ID'
      )
    }

    const form = new FormData()
    form.append(keys.name, data.name)
    form.append(keys.source, String(sourceId))
    form.append(keys.status, String(config.statusId))
    form.append(keys.assigned, String(config.assignedId))
    form.append(keys.email, data.email)
    if (data.company) form.append(keys.company, data.company)
    if (data.phone) form.append(keys.phone, data.phone)
    form.append(keys.description, leadDescription(data))

    const res = await fetch(config.endpoint, {
      method: 'POST',
      headers: headers(config),
      body: form,
      // Never follow a redirect with the token attached
      redirect: 'manual',
      signal: timeout(config),
    })

    const reply: { status?: unknown; message?: unknown; record_id?: unknown } | null = await res
      .json()
      .catch(() => null)

    if (!res.ok || !reply || reply.status !== true) {
      throw new Error(
        `CRM refused the lead (HTTP ${res.status}): ${safeMessage(reply?.message ?? 'no readable reply', config.token)}`
      )
    }

    // The lead exists now. Older versions of the module don't send an ID back.
    const id = reply.record_id
    return { id: typeof id === 'number' || typeof id === 'string' ? String(id) : 'unknown' }
  } }
}

export const perfexAdapter: CRMAdapter = {
  async createLead(data) {
    return perfex(readConfig()).createLead(data)
  },
}
