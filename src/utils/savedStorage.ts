import type { Combination, SavedCombination } from '../types'
import { findPaint } from '../data/paintColors'
import { sameCombo } from './urlState'

export const STORAGE_KEY = 'condo-paint-visualizer:saved:v1'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function validSelection(v: unknown): v is string {
  return typeof v === 'string' && (v === 'original' || findPaint(v)?.id === v)
}

/** Read saved combinations, discarding anything malformed. Never throws. */
export function loadSaved(storage: StorageLike | null): SavedCombination[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (x): x is SavedCombination =>
        !!x &&
        typeof x === 'object' &&
        typeof (x as SavedCombination).id === 'string' &&
        typeof (x as SavedCombination).name === 'string' &&
        typeof (x as SavedCombination).createdAt === 'string' &&
        validSelection((x as SavedCombination).walls) &&
        validSelection((x as SavedCombination).siding),
    )
  } catch {
    return []
  }
}

/** Persist; returns false when storage is unavailable or full. */
export function persistSaved(storage: StorageLike | null, list: SavedCombination[]): boolean {
  if (!storage) return false
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

export function defaultName(c: Combination): string {
  const n = (s: string) => (s === 'original' ? 'Original' : (findPaint(s)?.name ?? 'Original'))
  return `${n(c.walls)} walls / ${n(c.siding)} siding`
}

export function findDuplicate(list: SavedCombination[], c: Combination): SavedCombination | undefined {
  return list.find((s) => sameCombo(s, c))
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export type AddResult = { status: 'added'; item: SavedCombination; list: SavedCombination[] } | { status: 'duplicate'; item: SavedCombination; list: SavedCombination[] }

export function addSaved(list: SavedCombination[], c: Combination, name?: string, now = new Date()): AddResult {
  const dup = findDuplicate(list, c)
  if (dup) return { status: 'duplicate', item: dup, list }
  const item: SavedCombination = {
    id: newId(),
    name: (name ?? '').trim() || defaultName(c),
    walls: c.walls,
    siding: c.siding,
    createdAt: now.toISOString(),
  }
  return { status: 'added', item, list: [item, ...list] }
}

export function renameSaved(list: SavedCombination[], id: string, name: string): SavedCombination[] {
  return list.map((s) => (s.id === id ? { ...s, name: name.trim() || defaultName(s) } : s))
}

export function deleteSaved(list: SavedCombination[], id: string): SavedCombination[] {
  return list.filter((s) => s.id !== id)
}

export function safeLocalStorage(): StorageLike | null {
  try {
    const s = window.localStorage
    const k = '__cpv_probe__'
    s.setItem(k, '1')
    s.removeItem(k)
    return s
  } catch {
    return null
  }
}
