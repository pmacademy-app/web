/**
 * Clay artwork for the public website (server components).
 *
 * Everything here was rendered in-house from one scene, so the nine module models are
 * the same objects a visitor sees standing along the path in the landscapes. Models are
 * shown small and rounded, landscapes at full width.
 */

import Image from 'next/image'

import { cn } from '@/lib/utils'

export type LandscapeName = 'hero' | 'sunset' | 'trailhead' | 'path'

const LANDSCAPE_ALT: Record<LandscapeName, string> = {
  hero: 'A clay model landscape. A path passes nine stands, one for each module, and climbs to a flag beside a finished page',
  sunset: 'The end of the clay path at sunset, with the flag and the finished page on the hill',
  path: 'The clay path seen up close, with a stand for each module and the flag at the top of the hill',
  trailhead: 'The start of the clay path, with the first stands ahead',
}

interface LandscapeProps {
  name: LandscapeName
  className?: string
  /** A backdrop that adds nothing to the words over it: no alt text. */
  decorative?: boolean
  /** Only for the picture at the top of a page. */
  preload?: boolean
  sizes?: string
}

/** Fills its positioned parent. */
export function Landscape({ name, className, decorative = false, preload = false, sizes = '100vw' }: LandscapeProps) {
  return (
    <Image
      src={`/marketing/site/landscape-${name}.webp`}
      alt={decorative ? '' : LANDSCAPE_ALT[name]}
      fill
      preload={preload}
      sizes={sizes}
      className={cn('object-cover', className)}
    />
  )
}

export type ModelName =
  | 'module-1' | 'module-2' | 'module-3' | 'module-4' | 'module-5'
  | 'module-6' | 'module-7' | 'module-8' | 'module-9'
  | 'model-books' | 'model-price' | 'model-lesson' | 'model-cards' | 'model-page' | 'model-time'
  | 'model-nodes' | 'model-question'
  | 'medal'

interface ModelProps {
  name: ModelName
  /** Rendered size in CSS pixels. */
  size: number
  /** Leave empty when the words beside it already say the same thing. */
  alt?: string
  className?: string
}

/** Small rounded picture of one clay model. */
export function Model({ name, size, alt = '', className }: ModelProps) {
  return (
    <Image
      src={`/marketing/site/${name}.webp`}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={cn('shrink-0 rounded-[28%] object-cover', className)}
    />
  )
}

/** The model for a module, 1 to 9. */
export function moduleModel(n: number): ModelName {
  return `module-${n}` as ModelName
}
