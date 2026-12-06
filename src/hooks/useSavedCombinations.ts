import { useCallback, useMemo, useState } from 'react'
import type { Combination, SavedCombination } from '../types'
import {
  addSaved,
  deleteSaved,
  loadSaved,
  persistSaved,
  renameSaved,
  safeLocalStorage,
  type AddResult,
} from '../utils/savedStorage'

export interface SavedApi {
  saved: SavedCombination[]
  /** false when the browser blocks local storage (e.g. some private modes) */
  storageAvailable: boolean
  add: (c: Combination, name?: string) => AddResult & { persisted: boolean }
  rename: (id: string, name: string) => void
  remove: (id: string) => void
}

export function useSavedCombinations(): SavedApi {
  const storage = useMemo(() => safeLocalStorage(), [])
  const [saved, setSaved] = useState<SavedCombination[]>(() => loadSaved(storage))

  const commit = useCallback(
    (list: SavedCombination[]) => {
      setSaved(list)
      return persistSaved(storage, list)
    },
    [storage],
  )

  const add = useCallback(
    (c: Combination, name?: string) => {
      const res = addSaved(saved, c, name)
      const persisted = res.status === 'added' ? commit(res.list) : true
      return { ...res, persisted }
    },
    [saved, commit],
  )

  return {
    saved,
    storageAvailable: storage !== null,
    add,
    rename: (id, name) => void commit(renameSaved(saved, id, name)),
    remove: (id) => void commit(deleteSaved(saved, id)),
  }
}
