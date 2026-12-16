import { randomBytes } from 'node:crypto'
import { inject } from 'vitest'

export const ADMIN_EMAIL = 'admin@holding-company.example'
export const baseUrl = () => inject('baseUrl')
export const adminPassword = () => inject('adminPassword')

/** Every lead the app has sent to the fake CRM so far, oldest first. */
export async function crmRequests(): Promise<Array<{ authtoken: string; fields: Record<string, string> }>> {
  return (await fetch(`${inject('crmUrl')}/__requests`)).json()
}

// Locally there is no proxy in front of `next start`, so each test can present
// its own random client IP and stay clear of the per-IP rate limits.
export const freshIp = () => `10.${[...randomBytes(3)].join('.')}`

export type ApiResult = { status: number; body: any } // eslint-disable-line @typescript-eslint/no-explicit-any

async function toResult(res: Response): Promise<ApiResult> {
  return { status: res.status, body: await res.json().catch(() => null) }
}

export async function postQuote(body: unknown, opts: { ip?: string; raw?: string } = {}) {
  const res = await fetch(`${baseUrl()}/api/quotes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': opts.ip ?? freshIp() },
    body: opts.raw ?? JSON.stringify(body),
  })
  return toResult(res)
}

/** A logged-in (or anonymous) admin client with its own cookie jar. */
export class AdminClient {
  private jar = new Map<string, string>()
  constructor(private ip = freshIp()) {}

  private store(res: Response) {
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';')
      const i = kv.indexOf('=')
      this.jar.set(kv.slice(0, i), kv.slice(i + 1))
    }
  }

  get cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ')
  }

  get loggedIn() {
    return [...this.jar.keys()].some((k) => k.includes('session-token'))
  }

  /** NextAuth's error code from the last login() (e.g. CredentialsSignin), if any. */
  lastLoginError: string | null = null

  /** Returns true when NextAuth issued a session cookie. */
  async login(password = adminPassword(), email = ADMIN_EMAIL) {
    this.jar.clear()
    this.lastLoginError = null
    const csrfRes = await fetch(`${baseUrl()}/api/auth/csrf`)
    this.store(csrfRes)
    const { csrfToken } = await csrfRes.json()
    const res = await fetch(`${baseUrl()}/api/auth/callback/credentials`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        cookie: this.cookie,
        'x-forwarded-for': this.ip,
      },
      body: new URLSearchParams({ csrfToken, email, password, json: 'true' }),
    })
    this.store(res)
    // json=true makes NextAuth answer { url }; failures carry ?error=<code>
    const url = (await res.json().catch(() => null))?.url
    if (url) this.lastLoginError = new URL(url, baseUrl()).searchParams.get('error')
    return this.loggedIn
  }

  async api(method: string, path: string, body?: unknown, raw?: string) {
    const res = await fetch(`${baseUrl()}${path}`, {
      method,
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json', cookie: this.cookie, 'x-forwarded-for': this.ip },
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    })
    return toResult(res)
  }

  async page(path: string) {
    return fetch(`${baseUrl()}${path}`, { redirect: 'manual', headers: { cookie: this.cookie } })
  }
}

export async function loggedInAdmin() {
  const admin = new AdminClient()
  if (!(await admin.login())) throw new Error('admin login failed')
  return admin
}
