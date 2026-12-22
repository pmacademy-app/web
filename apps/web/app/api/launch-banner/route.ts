import { NextResponse } from 'next/server'

import { withRoute } from '@/lib/api/with-route'
import {
  PRODUCT_HUNT_BANNER_FLAG,
  isProductHuntBannerVisible,
} from '@/lib/launch/product-hunt-launch'
import { globalFeatureFlagService } from '@/lib/notifications/feature-flags/service'

export const dynamic = 'force-dynamic'

/**
 * Tells the marketing pages whether to show the Product Hunt launch bar.
 *
 * Public by necessity: visitors are not signed in. The answer is one boolean and
 * carries no caller data. It is cached at the edge for a minute, so turning the flag off
 * in the admin console takes the bar down within about two minutes.
 */
export const GET = withRoute(
  {
    actor: { allow: ['anonymous', 'learner'] },
    operation: 'launch_banner.read',
    domain: 'api',
    summary: 'Unexpected failure reading the launch banner state',
    errorMessage: 'Failed to read the launch banner state',
  },
  async () => {
    // A failed flag read keeps the compiled default (on), so the bar still shows after
    // the launch start. An admin turning it off is picked up on the next good read.
    const enabled = await globalFeatureFlagService.isEnabledAsync(PRODUCT_HUNT_BANNER_FLAG, true)
    const visible = isProductHuntBannerVisible(Date.now(), enabled)
    return NextResponse.json(
      { success: true, visible },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=60' } }
    )
  }
)
