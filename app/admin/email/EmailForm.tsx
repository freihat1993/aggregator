'use client'

import { useState } from 'react'
import type { EmailSettings } from '@/lib/email-settings'
import styles from './email.module.css'

export default function EmailForm({ initial, configured }: { initial: EmailSettings; configured: boolean }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [customer, setCustomer] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const change = (patch: Partial<EmailSettings>) => {
    setDraft({ ...draft, ...patch })
    setNotice('')
  }
  const subject = customer ? draft.customerSubject : draft.adminSubject
  const enabled = customer ? draft.customerEnabled : draft.adminEnabled
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft)
  async function save() {
    setBusy(true)
    try {
      const response = await fetch('/api/admin/email', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft),
      })
      const body = await response.json()
      if (!response.ok) return setNotice(body.error || 'Could not save changes.')
      setSaved(body)
      setDraft(body)
      setNotice('Saved. New quotes will use these settings.')
    } catch { setNotice('Unable to save. Check the connection and try again.') }
    finally { setBusy(false) }
  }
  return <form className={styles.root} onSubmit={event => { event.preventDefault(); void save() }}>
    <h1>Email</h1>
    <p>Choose what happens after a customer requests a quote.</p>
    {!configured && <div className={styles.warning}>Delivery is off on this server. Configure RESEND_API_KEY to send email.</div>}
    <fieldset disabled={busy}>
      <div className={styles.tabs}>
        {['Customer', 'Admin'].map((label, i) =>
          <button type="button" key={label} aria-pressed={customer === (i === 0)}
            onClick={() => { setCustomer(i === 0); setNotice('') }}>{label}</button>)}
      </div>
      <div className={styles.columns}>
        <section>
          <h2>{customer ? 'Customer thank-you' : 'Admin notification'}</h2>
          <label className={styles.check}>
            <input type="checkbox" checked={enabled}
              onChange={e => change(customer ? { customerEnabled: e.target.checked } : { adminEnabled: e.target.checked })}/>
            {customer ? 'Send a thank-you to the customer' : 'Send new quotes to the team'}
          </label>
          {!customer && <label>Admin inbox<input type="email" required maxLength={254} className="form-input"
            value={draft.adminEmail} onChange={e => change({ adminEmail: e.target.value })}/></label>}
          <label>Subject<input required maxLength={150} className="form-input" value={subject}
            onChange={e => change(customer ? { customerSubject: e.target.value } : { adminSubject: e.target.value })}/></label>
          {customer ? <label>Message<textarea className="form-input" required rows={6} maxLength={1500}
            value={draft.customerMessage} onChange={e => change({ customerMessage: e.target.value })}/></label>
            : <p>The customer’s contact details, selections, prices, billing cycle and notes are added automatically. Reply to contact the customer directly.</p>}
        </section>
        <section className={styles.preview}>
          <div className={styles.caption}>Preview · Sample quote</div>
          <p>To · {customer ? 'customer@example.com' : draft.adminEmail}</p>
          <h2>{subject}{!customer && ' from Sam (Example Co.)'}</h2>
          {customer ? <p className={styles.message}>{draft.customerMessage}</p> :
            <><p>Sam · Example Co.<br/>customer@example.com</p>
              <h3>Custom bundle · Monthly</h3>
              <div className={styles.item}>Social media marketing <b>350 JOD/mo</b></div>
              <div className={styles.item}>Website setup <b>800 JOD</b></div>
              <p>One-off total · 800 JOD<br/>Monthly total · 350 JOD/mo</p>
            </>}
          <p className={styles.ref}>Reference · Q-1042</p>
        </section>
      </div>
      <div className={styles.buttons}>
        <button className={styles.save} type="submit" disabled={!dirty}>{busy ? 'Saving…' : 'Save changes'}</button>
        <button type="button" disabled={!dirty} onClick={() => { setDraft(saved); setNotice('') }}>Discard</button>
        <span role="status">{notice || (dirty ? 'Unsaved changes' : '')}</span>
      </div>
    </fieldset>
  </form>
}
