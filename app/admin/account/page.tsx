export const dynamic = 'force-dynamic'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import ChangePasswordForm from './ChangePasswordForm'

export default async function AdminAccountPage() {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1
          style={{
            fontSize: '22px',
            fontWeight: 700,
            color: '#e8e8e8',
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
          }}
        >
          Account
        </h1>
        <div style={{ fontSize: '13px', color: '#8a8a8a', marginTop: '0.35rem' }}>
          Signed in as {session.user?.email}
        </div>
      </div>

      <div
        style={{
          background: '#1a1a1a',
          border: '1px solid #2a2a2a',
          borderRadius: '10px',
          padding: '2rem',
          maxWidth: '480px',
        }}
      >
        <div className="sec-header" style={{ marginBottom: '1.25rem', display: 'inline-block' }}>
          Change Password
        </div>
        <ChangePasswordForm />
      </div>
    </div>
  )
}
