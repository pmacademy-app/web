import { useEffect, useMemo, useState, type FocusEvent } from 'react'

import { useReducedMotion } from '@/hooks/use-reduced-motion'

/** Every self-switching panel on the website changes at this pace. */
export const AUTO_SWITCH_MS = 2000

/**
 * Index that steps through `count` items on a timer.
 *
 * It holds while the pointer is over the panel, while something inside has keyboard
 * focus, after the visitor presses pause, and always under prefers-reduced-motion.
 * Spread `holdProps` on the panel. Focus from a mouse click does not hold, otherwise one
 * click on a tab would stop the panel until the visitor clicks somewhere else.
 */
export function useAutoSwitch(count: number, ms: number = AUTO_SWITCH_MS) {
  const prefersReducedMotion = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  const running = !prefersReducedMotion && !paused && !hovered && !focused

  useEffect(() => {
    if (!running) return
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), ms)
    return () => window.clearTimeout(id)
  }, [running, index, count, ms])

  const holdProps = useMemo(
    () => ({
      onPointerEnter: () => setHovered(true),
      onPointerLeave: () => setHovered(false),
      onFocus: (e: FocusEvent) => setFocused(e.target.matches(':focus-visible')),
      onBlur: () => setFocused(false),
    }),
    [],
  )

  return { index, setIndex, running, paused, setPaused, holdProps, canAutoplay: !prefersReducedMotion }
}
