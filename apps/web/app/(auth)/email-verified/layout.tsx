import type { Metadata } from 'next'

// The page is a client component, so its tab title is set here.
export const metadata: Metadata = { title: 'Email change' }

export default function EmailVerifiedLayout({ children }: { children: React.ReactNode }) {
  return children
}
