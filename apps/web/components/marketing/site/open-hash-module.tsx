'use client'

import { useEffect } from 'react'

/** Opens the module a `#module-…` link points to: its lessons sit in a closed <details>. */
export function OpenHashModule() {
  useEffect(() => {
    const open = () => {
      const target = document.getElementById(window.location.hash.slice(1))
      const details = target?.querySelector('details')
      if (!target || !details) return
      details.open = true
      target.scrollIntoView()
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])

  return null
}
