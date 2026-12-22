/**
 * Product Hunt launch banner.
 *
 * Product Hunt launches start at 12:01 AM Pacific. On Wed 23 Dec 2026 Pacific time is
 * UTC-8, so the launch goes live at 08:01 UTC (1:31 PM IST).
 *
 * The banner has two switches:
 * - Start: this constant. Before it, the banner never shows, so the code can ship early.
 * - Stop: the PRODUCT_HUNT_BANNER_ENABLED feature flag, which an admin turns off in the
 *   admin console (Feature Flags). There is no automatic end date.
 */
export const PRODUCT_HUNT_LAUNCH_START_UTC = Date.UTC(2026, 11, 23, 8, 1, 0)

/** Feature flag an admin turns off to take the banner down. Defaults to on. */
export const PRODUCT_HUNT_BANNER_FLAG = 'PRODUCT_HUNT_BANNER_ENABLED'

/** Public page for the launch. Check it opens once the launch is live. */
export const PRODUCT_HUNT_LAUNCH_URL = 'https://www.producthunt.com/products/prodily-2'

/** localStorage key that remembers a visitor closed this banner. */
export const PRODUCT_HUNT_BANNER_DISMISS_KEY = 'prodily_ph_launch_banner_dismissed'

/** CSS custom property the banner sets while visible so the navbar and page can make room. */
export const LAUNCH_BANNER_HEIGHT_VAR = '--launch-banner-h'

/** The banner shows from the launch start while the admin flag is on. */
export function isProductHuntBannerVisible(nowMs: number, flagEnabled: boolean): boolean {
  return flagEnabled && nowMs >= PRODUCT_HUNT_LAUNCH_START_UTC
}
