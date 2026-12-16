import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { readEmailSettings } from '@/lib/email-settings'
import EmailForm from './EmailForm'

export const dynamic = 'force-dynamic'

export default async function EmailPage() {
  if (!await getServerSession(authOptions)) redirect('/admin/login')
  const initial = await readEmailSettings().catch(() => null)
  if (!initial) return <p role="alert">Email settings unavailable. Check the database and migration.</p>
  return <EmailForm initial={initial} configured={!!process.env.RESEND_API_KEY} />
}
