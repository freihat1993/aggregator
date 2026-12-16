import path from 'node:path'
import { fileURLToPath } from 'node:url'

const isDev = process.env.NODE_ENV !== 'production'

// Audit S-08. Everything the app loads is same-origin (next/font self-hosts the
// Google font at build time). 'unsafe-inline' is needed because Next injects
// inline hydration scripts and the UI uses inline style attributes throughout;
// moving to nonces would require rendering every page dynamically.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  // Browsers only honour HSTS over HTTPS, so this is inert on plain-http localhost
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Pin the project root so a lockfile in a parent directory isn't mistaken for it
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
  // Test-only: `E2E_COVERAGE=1 npm run test:e2e` builds unminified server code
  // with source maps so V8 coverage can be mapped back to the TypeScript files.
  // Normal builds are unaffected.
  ...(process.env.E2E_COVERAGE === '1' && {
    experimental: { serverSourceMaps: true, serverMinification: false },
  }),
}

export default nextConfig
