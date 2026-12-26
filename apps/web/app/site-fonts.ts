import { Wix_Madefor_Display, Wix_Madefor_Text } from 'next/font/google'

/**
 * Fonts for the public website (marketing, sign-in, public portfolio, certificate check).
 *
 * Kept out of the root layout so the signed-in app neither loads nor preloads them. Put
 * SITE_FONTS on the outermost element of a public layout: `.site-root` in globals.css
 * then points font-sans, font-heading and font-display at these faces for everything
 * inside. Content that portals to <body> (the mobile menu) needs the class again.
 */
const text = Wix_Madefor_Text({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-site-text',
})

const display = Wix_Madefor_Display({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-site-display',
})

export const SITE_FONTS = `${text.variable} ${display.variable} site-root`
