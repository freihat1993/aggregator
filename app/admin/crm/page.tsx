import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/auth'
import { getOverride, view } from '@/lib/crm/settings'
import SettingsForm from './SettingsForm'

export const dynamic = 'force-dynamic'

export default async function CrmPage() {
  if (!await getServerSession(authOptions)) redirect('/admin/login')
  const initial = await getOverride().then(view).catch(() => null)
  if (!initial) return <p role="alert">CRM settings unavailable. Check the database connection and migration.</p>
  return <SettingsForm initial={initial} />
}
