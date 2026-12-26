import { Wix_Madefor_Display, Wix_Madefor_Text } from 'next/font/google'

/**
 * SITE_FONTS without the preload, for the root error and not-found pages. Next attaches
 * those two to every route, so preloading there would add the fonts to the signed-in app.
 */
const text = Wix_Madefor_Text({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--font-site-text',
})

const display = Wix_Madefor_Display({
  subsets: ['latin'],
  display: 'swap',
  preload: false,
  variable: '--font-site-display',
})

export const SITE_FONTS_LAZY = `${text.variable} ${display.variable} site-root`
