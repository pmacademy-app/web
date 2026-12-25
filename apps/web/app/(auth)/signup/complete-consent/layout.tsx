import type { Metadata } from 'next'

// The page is a client component, so its tab title is set here.
export const metadata: Metadata = { title: 'Confirm your account' }

export default function CompleteConsentLayout({ children }: { children: React.ReactNode }) {
  return children
}
