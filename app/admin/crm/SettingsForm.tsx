'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { defaultFields, type CrmView, type CrmForm, type FieldNames } from '@/lib/crm/contract'
import styles from './crm.module.css'

const ids = [
  ['statusId', 'Lead status ID', 'Setup → Leads → Statuses'],
  ['assignedId', 'Assigned staff ID', 'The staff member who receives new leads'],
  ['defaultSourceId', 'Default source ID', 'Optional fallback for direct quotes and sites without a source'],
] as const

function Field({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <label className={styles.field}><span>{title}</span>{children}{hint && <small>{hint}</small>}</label>
}

export default function SettingsForm({ initial }: { initial: CrmView }) {
  const [saved, setSaved] = useState(initial)
  const [form, setForm] = useState(initial.settings)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState<{ text: string; success: boolean } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const changed = !!token || JSON.stringify(form) !== JSON.stringify(saved.settings)
  const newAddress = form.endpoint.trim() !== saved.settings.endpoint
  const tokenHint = newAddress ? 'Enter a new token for the new address.'
    : saved.tokenSource === 'none' ? 'Use a Perfex API token with Leads → Create permission.'
    : 'A ' + (saved.tokenSource === 'admin' ? 'saved' : 'server') + ' token is in use. Leave blank to keep it.'

  function update(patch: Partial<CrmForm>) {
    setForm({ ...form, ...patch })
    setNotice(null)
    setConfirmReset(false)
  }

  async function submit(method: 'POST' | 'PUT' | 'DELETE') {
    setBusy(method)
    setNotice(null)
    try {
      const response = await fetch('/api/admin/crm', {
        method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(method === 'DELETE' ? { revision: saved.revision } :
          { revision: saved.revision, settings: form, token }),
      })
      const data = await response.json()
      if (!response.ok) return setNotice({ text: data.error || 'Could not update CRM settings.', success: false })
      if (method === 'POST') {
        setNotice({ text: (data.status ? 'HTTP ' + data.status + ' · ' : '') + data.message, success: data.result === 'reachable' })
        return
      }
      setSaved(data)
      setForm(data.settings)
      setToken('')
      setConfirmReset(false)
      setNotice({ text: method === 'DELETE' ? 'Server settings restored.' : 'Settings saved. Changes apply to the next quote.', success: true })
    } catch {
      setNotice({ text: 'Could not reach the app. Reload to check your saved settings.', success: false })
    } finally { setBusy('') }
  }

  return <form className={styles.panel} onSubmit={e => { e.preventDefault(); void submit('PUT') }}>
    <header className={styles.row}>
      <div><h1>CRM settings</h1>
        <p>{saved.revision ? 'Admin settings' : 'Server settings'} · {saved.settings.enabled ? 'Perfex enabled' : 'Perfex off'}
          {changed && ' · Unsaved changes'}</p></div>
      <Link href="/admin/websites">Website sources ↗</Link>
    </header>
    <fieldset disabled={!!busy}>
      <section>
        <div className={styles.row}>
          <div><h2>Perfex CRM</h2><p>Send a lead when a customer requests a quote.</p></div>
          <label className={styles.toggle}><input type="checkbox" checked={form.enabled}
            onChange={e => update({ enabled: e.target.checked })} /> Send leads</label>
        </div>
        <Field title="Leads API URL" hint={saved.origins.length ? 'Approved origins · ' + saved.origins.join(', ') : 'Set CRM_API_URL or CRM_ALLOWED_ORIGINS on the server first.'}>
          <input type="url" required maxLength={512} className="form-input" value={form.endpoint}
            onChange={e => update({ endpoint: e.target.value })} />
        </Field>
        <div className={styles.pair}>
          <Field title="Authentication">
            <select className="form-input" value={form.auth} onChange={e => update({ auth: e.target.value as CrmForm['auth'] })}>
              <option value="authtoken">authtoken</option><option value="Bearer">Authorization · Bearer</option>
              <option value="X-API-Key">X-API-Key</option>
            </select>
          </Field>
          <Field title="API token" hint={tokenHint}>
            <input type="password" autoComplete="new-password" spellCheck={false} maxLength={4096} className="form-input"
              required={newAddress || (form.enabled && saved.tokenSource === 'none')}
              placeholder={saved.tokenSource === 'none' || newAddress ? 'Enter token' : 'Replace token'}
              value={token} onChange={e => { setToken(e.target.value); setNotice(null); setConfirmReset(false) }} />
          </Field>
        </div>
      </section>
      <section>
        <h2>Lead defaults</h2>
        <div className={styles.grid}>
          {ids.map(([key, title, hint]) => <Field key={key} title={title} hint={hint}>
            <input type="number" min={1} max={2000000000} required={key !== 'defaultSourceId'} className="form-input"
              value={form[key] ?? ''} onChange={e => update({ [key]: e.target.value ? Number(e.target.value) : null })} />
          </Field>)}
        </div>
        <p>A website’s CRM Source ID takes priority. Without either source, the quote is saved and no lead is sent.</p>
      </section>
      <details>
        <summary>Advanced · timeout and API field names</summary>
        <p>Change these only if the CRM changes its request format. Use a unique name for each field.</p>
        <div className={styles.grid}>
          <Field title="Timeout (seconds)">
            <input className="form-input" type="number" required min={1} max={15} value={form.timeoutSeconds || ''}
              onChange={e => update({ timeoutSeconds: Number(e.target.value) })} />
          </Field>
          {(Object.keys(defaultFields) as (keyof FieldNames)[]).map(key =>
            <Field key={key} title={key[0].toUpperCase() + key.slice(1)}>
              <input className="form-input" value={form.fields[key]} required pattern="[a-zA-Z][a-zA-Z0-9_]{0,49}"
                onChange={e => update({ fields: { ...form.fields, [key]: e.target.value } })} />
            </Field>)}
        </div>
        <button type="button" onClick={() => update({ fields: defaultFields, timeoutSeconds: 8 })}>Restore field defaults</button>
      </details>
      <div className={styles.row}>
        <div className={styles.actions}>
          <button type="submit" className={styles.save} disabled={!changed}>{busy === 'PUT' ? 'Saving…' : 'Save settings'}</button>
          <button type="button" onClick={() => submit('POST')}>{busy === 'POST' ? 'Checking…' : 'Check connection'}</button>
        </div>
        {saved.revision && <button type="button" onClick={() => setConfirmReset(!confirmReset)}>Use server settings</button>}
      </div>
      <p>The check uses this form without saving it or creating a lead.</p>
      {confirmReset && <div className={styles.reset}>
        <p>This removes the admin overrides and saved token. The server configuration will apply immediately.</p>
        <button type="button" onClick={() => submit('DELETE')}>Confirm reset</button>
        <button type="button" onClick={() => setConfirmReset(false)}>Cancel</button>
      </div>}
    </fieldset>
    {notice && <div role="status" className={notice.success ? styles.ok : styles.warn}>{notice.text}</div>}
  </form>
}
