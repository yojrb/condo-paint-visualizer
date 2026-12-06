import { useEffect, useState } from 'react'
import type { Combination } from '../types'
import { applyComboToSearch, parseUrlState, type ParsedUrlState } from '../utils/urlState'

/** Initial state from the URL (read once). */
export function useInitialUrlState(): ParsedUrlState {
  const [state] = useState(() => parseUrlState(window.location.search))
  return state
}

/**
 * Keep the address bar in sync with the current combination using
 * history.replaceState (no reloads, no history spam while browsing colors).
 */
export function useSyncUrl(combo: Combination): void {
  useEffect(() => {
    const next = applyComboToSearch(window.location.search, combo)
    if (next !== window.location.search) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${next}${window.location.hash}`)
    }
  }, [combo])
}
