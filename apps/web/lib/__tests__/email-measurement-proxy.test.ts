import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'

import { proxy } from '@/proxy'

const ID = '11111111-2222-4333-8444-555555555555'
const location = async (url: string) => {
  const res = await proxy(new NextRequest(url, { headers: { host: new URL(url).host } }))
  return new URL(res.headers.get('location')!)
}

describe('an emailed link keeps its id through a redirect', () => {
  it('to sign in', async () => {
    const to = await location(`https://dashboard.prodily.app/review?em=${ID}`)
    expect(to.searchParams.get('next')).toBe(`/review?em=${ID}`)
  })

  it('from the main site to the dashboard address', async () => {
    const to = await location(`https://prodily.app/review?em=${ID}`)
    expect(to.search).toBe(`?em=${ID}`)
  })
})
