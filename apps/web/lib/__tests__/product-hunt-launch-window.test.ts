import { describe, expect, it } from 'vitest'
import {
  PRODUCT_HUNT_BANNER_FLAG,
  PRODUCT_HUNT_LAUNCH_START_UTC,
  isProductHuntBannerVisible,
} from '@/lib/launch/product-hunt-launch'
import { DEFAULT_FEATURE_FLAGS } from '@/lib/notifications/feature-flags/service'

describe('Product Hunt launch banner', () => {
  it('starts at 12:01 AM Pacific on 23 Dec 2026 (08:01 UTC, 1:31 PM IST)', () => {
    expect(new Date(PRODUCT_HUNT_LAUNCH_START_UTC).toISOString()).toBe('2026-12-23T08:01:00.000Z')
  })

  it('is hidden before the launch, even with the flag on', () => {
    expect(isProductHuntBannerVisible(PRODUCT_HUNT_LAUNCH_START_UTC - 1, true)).toBe(false)
  })

  it('shows from the first second of the launch while the flag is on', () => {
    expect(isProductHuntBannerVisible(PRODUCT_HUNT_LAUNCH_START_UTC, true)).toBe(true)
  })

  it('has no end date: still shows weeks later until an admin turns it off', () => {
    const fortyDaysLater = PRODUCT_HUNT_LAUNCH_START_UTC + 40 * 24 * 60 * 60 * 1000
    expect(isProductHuntBannerVisible(fortyDaysLater, true)).toBe(true)
  })

  it('is hidden at any time once the admin turns the flag off', () => {
    expect(isProductHuntBannerVisible(PRODUCT_HUNT_LAUNCH_START_UTC, false)).toBe(false)
    expect(isProductHuntBannerVisible(PRODUCT_HUNT_LAUNCH_START_UTC + 1e9, false)).toBe(false)
  })

  it('has an admin flag that defaults to on', () => {
    expect(DEFAULT_FEATURE_FLAGS[PRODUCT_HUNT_BANNER_FLAG]).toBe(true)
  })
})
