import { withAuth } from 'next-auth/middleware'

// Second line of defence for the admin panel (audit S-07): every /admin page
// except the login screen requires a valid session before it renders, even if
// a future page forgets its own getServerSession check. API routes are not
// matched here — they answer 401 themselves, and public endpoints such as
// POST /api/quotes share paths with admin ones.
export default withAuth({
  pages: { signIn: '/admin/login' },
})

export const config = {
  matcher: ['/admin', '/admin/((?!login(?:/|$)).*)'],
}
