import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import AdminSidebar from './AdminSidebar'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)

  if (!session) {
    // No session — render children only (login page will show)
    return <>{children}</>
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#0D0D0D' }}>
      <AdminSidebar userName={session.user?.name ?? 'Admin'} />
      <main
        style={{
          flex: 1,
          marginLeft: '220px',
          overflowY: 'auto',
          minHeight: '100vh',
          padding: '2rem',
        }}
      >
        {children}
      </main>
    </div>
  )
}
