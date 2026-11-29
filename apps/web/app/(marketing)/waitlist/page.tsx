import { redirect } from 'next/navigation'
import { appHref } from '@/lib/hosts'

export default function WaitlistPage() {
  redirect(appHref('/signup'))
}

