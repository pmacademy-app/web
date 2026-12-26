import { describe, expect, it } from 'vitest'

import { appOrigin, MARKETING_ORIGIN } from '@/lib/hosts'
import { tagEmailLinks } from '@/lib/notifications/email-links'

const ID = '11111111-2222-4333-8444-555555555555'
const app = appOrigin()
const tagged = (html: string, text = '') => tagEmailLinks({ html, text, subject: 's' }, ID)

describe('tagEmailLinks', () => {
  it('tags our links, keeping query and hash, and never twice', () => {
    const once = tagged(
      `<a href="${app}/dashboard?a=1&amp;b=2#top">x</a> <a href="${MARKETING_ORIGIN}">y</a>`,
      `Open ${app}/review. Or ${app}/x?a=1&b=2#h`
    )
    expect(once.html).toBe(
      `<a href="${app}/dashboard?a=1&amp;b=2&amp;em=${ID}#top">x</a> <a href="${MARKETING_ORIGIN}?em=${ID}">y</a>`
    )
    expect(once.text).toBe(`Open ${app}/review?em=${ID}. Or ${app}/x?a=1&b=2&em=${ID}#h`)
    expect(once.subject).toBe('s')
    expect(tagEmailLinks(once, ID)).toEqual(once)
  })

  it('leaves APIs, images, mailto and other sites alone', () => {
    const html =
      `<img src="${app}/logo.png"><a href="${app}/api/email/unsubscribe?t=1">u</a>` +
      `<a href="mailto:a@example.com">m</a><a href="https://example.com/x">o</a><a href="{{link}}">t</a>`
    expect(tagged(html).html).toBe(html)
  })

  it('returns the email untouched when tagging fails', () => {
    const broken = { html: null as unknown as string, text: 't' }
    expect(tagEmailLinks(broken, ID)).toBe(broken)
  })
})
