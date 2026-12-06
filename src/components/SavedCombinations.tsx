import { useEffect, useState } from 'react'
import { Columns2, Download, Link2, Pencil, RotateCcw, Trash2, Check, X } from 'lucide-react'
import type { Combination, SavedCombination } from '../types'
import { SelectedColors } from './SelectedColors'
import { sameCombo } from '../utils/urlState'

interface Props {
  saved: SavedCombination[]
  current: Combination
  storageAvailable: boolean
  thumbnail: (c: Combination) => string | null
  version: number
  onLoad: (c: SavedCombination) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
  onExport: (c: SavedCombination) => void
  onCompare: (c: SavedCombination) => void
  onCopyLink: (c: SavedCombination) => void
}

function Thumb({ combo, thumbnail, version, alt }: { combo: Combination; thumbnail: Props['thumbnail']; version: number; alt: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    const id = window.setTimeout(() => alive && setUrl(thumbnail(combo)), 0)
    return () => {
      alive = false
      window.clearTimeout(id)
    }
  }, [combo, thumbnail, version])
  return url ? (
    <img src={url} alt={alt} className="block aspect-[4/3] w-full object-cover" />
  ) : (
    <div className="aspect-[4/3] w-full animate-pulse bg-stone-200" aria-hidden />
  )
}

function Card({ item, isCurrent, ...p }: { item: SavedCombination; isCurrent: boolean } & Omit<Props, 'saved' | 'current' | 'storageAvailable'>) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item.name)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const date = new Date(item.createdAt)

  const commit = () => {
    p.onRename(item.id, draft)
    setEditing(false)
  }

  return (
    <li className={`flex flex-col overflow-hidden rounded-xl border bg-white ${isCurrent ? 'border-stone-900 ring-1 ring-stone-900' : 'border-stone-200'}`}>
      <button type="button" onClick={() => p.onLoad(item)} className="group relative block focus-visible:outline-3 focus-visible:outline-sky-600" aria-label={`Show ${item.name} on the photo`}>
        <Thumb combo={item} thumbnail={p.thumbnail} version={p.version} alt="" />
        {isCurrent && <span className="absolute left-2 top-2 rounded bg-stone-900 px-2 py-0.5 text-xs font-semibold text-white">Showing now</span>}
      </button>
      <div className="flex flex-1 flex-col gap-3 p-3">
        {editing ? (
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              commit()
            }}
          >
            <label className="sr-only" htmlFor={`rename-${item.id}`}>
              Name for this combination
            </label>
            <input
              id={`rename-${item.id}`}
              autoFocus
              value={draft}
              maxLength={80}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  setDraft(item.name)
                  setEditing(false)
                }
              }}
              className="min-w-0 flex-1 rounded-md border border-stone-400 px-2 py-1.5 text-sm"
            />
            <button type="submit" className="icon-btn" aria-label="Save name">
              <Check className="size-4" aria-hidden />
            </button>
            <button type="button" className="icon-btn" aria-label="Cancel renaming" onClick={() => (setDraft(item.name), setEditing(false))}>
              <X className="size-4" aria-hidden />
            </button>
          </form>
        ) : (
          <div>
            <h3 className="font-semibold leading-snug text-stone-900">{item.name}</h3>
            <p className="text-xs text-stone-500">Saved {isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
          </div>
        )}
        <SelectedColors combo={item} compact />
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          <button type="button" className="chip-btn" onClick={() => p.onLoad(item)}>
            <RotateCcw className="size-3.5" aria-hidden /> Show
          </button>
          <button type="button" className="chip-btn" onClick={() => p.onCompare(item)}>
            <Columns2 className="size-3.5" aria-hidden /> Compare
          </button>
          <button type="button" className="chip-btn" onClick={() => p.onExport(item)}>
            <Download className="size-3.5" aria-hidden /> Export
          </button>
          <button type="button" className="chip-btn" onClick={() => p.onCopyLink(item)}>
            <Link2 className="size-3.5" aria-hidden /> Copy link
          </button>
          <button type="button" className="chip-btn" onClick={() => (setDraft(item.name), setEditing(true))} aria-label={`Rename ${item.name}`}>
            <Pencil className="size-3.5" aria-hidden /> Rename
          </button>
          {confirmDelete ? (
            <span className="flex items-center gap-1.5">
              <button type="button" className="chip-btn !border-red-700 !text-red-700" onClick={() => p.onDelete(item.id)}>
                Confirm delete
              </button>
              <button type="button" className="chip-btn" onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
            </span>
          ) : (
            <button type="button" className="chip-btn" onClick={() => setConfirmDelete(true)} aria-label={`Delete ${item.name}`}>
              <Trash2 className="size-3.5" aria-hidden /> Delete
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

export function SavedCombinations({ saved, current, storageAvailable, ...rest }: Props) {
  return (
    <section aria-labelledby="saved-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="saved-heading" className="text-xl font-semibold text-stone-900">
          Saved combinations
        </h2>
        <p className="text-sm text-stone-600">
          {storageAvailable
            ? 'Saved only in this browser on this device. They are not shared with anyone or synced to other devices.'
            : 'Your browser is blocking local storage, so saved combinations will be lost when you close this page.'}
        </p>
      </div>
      {saved.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-600">
          No saved combinations yet. Choose colors and press <strong>Save</strong> to keep a combination here.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {saved.map((s) => (
            <Card key={s.id} item={s} isCurrent={sameCombo(s, current)} {...rest} />
          ))}
        </ul>
      )}
    </section>
  )
}
