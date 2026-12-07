import { useCallback, useMemo, useState } from 'react'
import { safeLocalStorage } from '../utils/savedStorage'
import { addCustomColor, loadCustomColors, persistCustomColors, removeCustomColor } from '../utils/customColors'

export interface CustomColorsApi {
  ids: string[]
  add: (id: string) => void
  remove: (id: string) => void
}

/** Colors the user added by Sherwin-Williams code, remembered in this browser. */
export function useCustomColors(): CustomColorsApi {
  const storage = useMemo(() => safeLocalStorage(), [])
  const [ids, setIds] = useState<string[]>(() => loadCustomColors(storage))
  const add = useCallback(
    (id: string) =>
      setIds((cur) => {
        const next = addCustomColor(cur, id)
        if (next !== cur) persistCustomColors(storage, next)
        return next
      }),
    [storage],
  )
  const remove = useCallback(
    (id: string) =>
      setIds((cur) => {
        const next = removeCustomColor(cur, id)
        persistCustomColors(storage, next)
        return next
      }),
    [storage],
  )
  return { ids, add, remove }
}
