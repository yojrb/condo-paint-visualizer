import { useId, useState } from 'react'
import { Plus } from 'lucide-react'
import type { PaintColor, Surface } from '../types'
import { catalogSize, findPaint, parsePaintCode, searchPaintsByName } from '../data/paintColors'
import { SW_CATALOG_DATE } from '../data/swCatalog'
import { SURFACE_LABEL } from '../utils/selectionInfo'

interface Props {
  /** Add the color to "my colors" and select it for a surface. */
  onUse: (paint: PaintColor, surface: Surface) => void
}

/**
 * Lets people try any Sherwin-Williams color by its number (SW 7008,
 * HGSW7008 or 7008) or by name, using the bundled official color list.
 */
export function AddColorForm({ onUse }: Props) {
  const inputId = useId()
  const hintId = useId()
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<PaintColor | null>(null)

  const trimmed = text.trim()
  const num = parsePaintCode(trimmed)
  const byCode = num ? findPaint(num) : undefined
  const suggestions = !num && !picked && /[a-z]/i.test(trimmed) ? searchPaintsByName(trimmed) : []
  const match = picked ?? byCode ?? null
  const year = SW_CATALOG_DATE.slice(0, 4)

  let message: string | null = null
  if (trimmed && !match) {
    if (num) message = `No Sherwin-Williams color numbered SW ${num} is in this app's color list (the official list from ${year}). Check the number on the paint chip or color page.`
    else if (/^\D*\d/.test(trimmed) && !/[a-z]{3,}/i.test(trimmed.replace(/^(hg)?sw/i, ''))) message = 'Enter the 4-digit color number, for example SW 7008 or HGSW7008.'
    else if (trimmed.length >= 2 && suggestions.length === 0) message = `No color named “${trimmed}” was found. Try the color number instead.`
  }

  const use = (surface: Surface) => {
    if (!match) return
    onUse(match, surface)
    setText('')
    setPicked(null)
  }

  return (
    <section aria-labelledby={`${inputId}-h`} className="space-y-3 border-t border-stone-200 pt-5">
      <div>
        <h3 id={`${inputId}-h`} className="text-base font-semibold text-stone-900">
          Try another Sherwin-Williams color
        </h3>
        <p id={hintId} className="mt-0.5 text-sm text-stone-600">
          Type a color number from a paint chip (SW 7008, HGSW7008 or 7008) or a color name. Added colors appear with the swatches above.
        </p>
      </div>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (match) use('walls')
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Sherwin-Williams color number or name
        </label>
        <input
          id={inputId}
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. SW 7008 or Alabaster"
          aria-describedby={hintId}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setPicked(null)
          }}
          className="select"
        />
        {suggestions.length > 0 && (
          <ul aria-label="Matching colors" className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-200">
            {suggestions.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    setPicked(p)
                    setText(`${p.name} (${p.code})`)
                  }}
                  className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm hover:bg-stone-50 focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-sky-600"
                >
                  <span className="size-6 shrink-0 rounded ring-1 ring-stone-900/15" style={{ backgroundColor: p.hex }} aria-hidden />
                  <span className="min-w-0 flex-1 font-medium">{p.name}</span>
                  <span className="shrink-0 text-stone-600">{p.code}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {match && (
          <div className="flex items-center gap-3 rounded-lg border border-stone-200 p-2" role="status" aria-live="polite">
            <span className="size-12 shrink-0 rounded-md ring-1 ring-stone-900/15" style={{ backgroundColor: match.hex }} aria-hidden />
            <span className="min-w-0">
              <span className="block font-semibold">{match.name}</span>
              <span className="block text-sm text-stone-600">
                {match.code}
                {match.curated ? ' · already in the sample colors' : ''}
              </span>
            </span>
          </div>
        )}
        {message && (
          <p className="text-sm text-amber-800" role="status" aria-live="polite">
            {message}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          {(['walls', 'siding'] as const).map((surface) => (
            <button key={surface} type="button" className="btn-secondary" disabled={!match} onClick={() => use(surface)}>
              <Plus className="size-4" aria-hidden /> Use on {SURFACE_LABEL[surface].toLowerCase()}
            </button>
          ))}
        </div>
        <p className="text-xs text-stone-500">
          {catalogSize().toLocaleString()} colors from Sherwin-Williams' official color list ({year}). Newer colors may not be listed.
        </p>
      </form>
    </section>
  )
}
