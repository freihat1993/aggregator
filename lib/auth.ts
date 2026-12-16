import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { db } from './db'
import { clearFailures, clientIp, isBlocked, recordFailure } from './rate-limit'
import { LOGIN_RATE_LIMITED } from './auth-errors'

// Failed sign-ins allowed per 15 minutes. The per-email cap is higher so a
// stranger can't trivially lock the real admin out, but it still stops a
// distributed password spray.
const LOGIN_LIMITS = { perIp: 10, perEmail: 30, windowMs: 15 * 60 * 1000 }

// bcrypt hash (cost 12) of a random string — only used to equalise timing
const DUMMY_HASH = '$2b$12$THLesN4OPV0Mt46XaYDlF.RqUskWOOC7VaJ7E671JIHMy31b/3l7S'

// Admin sessions last one working day instead of NextAuth's 30-day default —
// the panel holds client personal data and JWT sessions can't be revoked early.
const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt', maxAge: SESSION_MAX_AGE_SECONDS },
  pages: {
    signIn: '/admin/login',
  },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null

        const email = credentials.email.trim().toLowerCase()
        const ipKey = `login:ip:${clientIp(req)}`
        const emailKey = `login:email:${email}`

        // Thrown errors reach the login page as ?error=<message>
        if (isBlocked(ipKey, LOGIN_LIMITS.perIp) || isBlocked(emailKey, LOGIN_LIMITS.perEmail)) {
          throw new Error(LOGIN_RATE_LIMITED)
        }

        const user = await db.adminUser.findUnique({ where: { email } })

        // Compare against a dummy hash when the user doesn't exist so the response
        // time doesn't reveal which emails are admin accounts.
        const passwordValid = await bcrypt.compare(credentials.password, user?.password ?? DUMMY_HASH)

        if (!user || !passwordValid) {
          recordFailure(ipKey, LOGIN_LIMITS.windowMs)
          recordFailure(emailKey, LOGIN_LIMITS.windowMs)
          return null
        }

        clearFailures(ipKey)
        clearFailures(emailKey)
        return { id: user.id, email: user.email, name: user.name }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.id = user.id
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        ;(session.user as { id?: unknown }).id = token.id
      }
      return session
    },
  },
}
