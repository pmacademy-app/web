import { useSyncExternalStore } from 'react'

const emptySubscribe = () => () => {}

/**
 * False in the HTML from the server and true once React handles the page. A form with a password
 * keeps its submit button off until then, so the browser cannot send the form itself.
 */
export function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}
