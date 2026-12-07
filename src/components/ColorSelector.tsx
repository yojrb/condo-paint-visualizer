import { Check, X } from 'lucide-react'
import type { Selection, Surface } from '../types'
import { PAINT_COLORS, findPaint } from '../data/paintColors'
import { ORIGINAL_SWATCH, SURFACE_LABEL } from '../utils/selectionInfo'

interface Props {
  surface: Surface
  value: Selection
  onChange: (value: Selection) => void
  /** Compact variant used inside the comparison panels. */
  idPrefix?: string
  /** Colors added by Sherwin-Williams code, shown after the sample-card colors. */
  extraIds?: string[]
  /** Remove an added color from the list (both surfaces). */
  onRemoveExtra?: (id: string) => void
}

interface Option {
  id: Selection
  name: string
  code: string
  hex: string
  original?: boolean
  added?: boolean
}

const OPTIONS: Option[] = PAINT_COLORS.map((p) => ({ id: p.id, name: p.name, code: p.code, hex: p.hex }))

/**
 * Accessible swatch grid built on native radio buttons: Tab moves into the
 * group, arrow keys move between colors, and the photo updates immediately.
 */
export function ColorSelector({ surface, value, onChange, idPrefix = 'main', extraIds = [], onRemoveExtra }: Props) {
  const name = `${idPrefix}-${surface}`
  const added: Option[] = extraIds.flatMap((id) => {
    const p = findPaint(id)
    return p && !p.curated ? [{ id: p.id, name: p.name, code: p.code, hex: p.hex, added: true }] : []
  })
  const options: Option[] = [
    { id: 'original', name: 'Original Color', code: 'Keep existing', hex: ORIGINAL_SWATCH[surface], original: true },
    ...OPTIONS,
    ...added,
  ]
  return (
    <fieldset className="@container min-w-0">
      <legend className="mb-2 text-base font-semibold text-stone-900">{SURFACE_LABEL[surface]} Color</legend>
      <div className="grid grid-cols-3 gap-2 @sm:grid-cols-4">
        {options.map((o) => {
          const selected = value === o.id
          const id = `${name}-${o.id}`
          return (
            <div key={o.id} className="relative min-w-0">
            <label
              htmlFor={id}
              title={`${o.name} ${o.original ? '' : o.code}`.trim()}
              className={`group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-lg border bg-white text-left transition-shadow has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sky-600 ${
                selected ? 'border-stone-900 shadow-[0_0_0_2px_rgb(28_25_23)]' : 'border-stone-300 hover:border-stone-500'
              }`}
            >
              <input
                type="radio"
                id={id}
                name={name}
                value={o.id}
                checked={selected}
                onChange={() => onChange(o.id)}
                className="sr-only"
                aria-label={o.original ? `Original color (keep existing ${surface})` : `${o.name}, ${o.code}`}
              />
              <span
                className="relative block aspect-[4/3] w-full"
                style={{
                  backgroundColor: o.hex,
                  backgroundImage: o.original
                    ? 'repeating-linear-gradient(135deg, rgba(255,255,255,.55) 0 3px, transparent 3px 9px)'
                    : undefined,
                }}
                aria-hidden
              >
                {selected && (
                  <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/95 text-stone-900 shadow ring-1 ring-stone-900/20">
                    <Check className="size-4" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="flex min-h-[3.1rem] flex-col justify-center px-1.5 py-1">
                <span className="text-[0.72rem] font-semibold leading-tight text-stone-900 break-words hyphens-auto sm:text-xs">{o.name}</span>
                <span className="text-[0.66rem] leading-tight text-stone-600 sm:text-[0.7rem]">{o.code}</span>
              </span>
            </label>
            {o.added && onRemoveExtra && (
              <button
                type="button"
                onClick={() => onRemoveExtra(o.id as string)}
                className="absolute left-1 top-1 grid size-7 cursor-pointer place-items-center rounded-full bg-white/95 text-stone-800 shadow ring-1 ring-stone-900/20 hover:bg-white focus-visible:outline-3 focus-visible:outline-sky-600"
                aria-label={`Remove ${o.name} from my added colors`}
                title="Remove from my added colors"
              >
                <X className="size-4" strokeWidth={2.5} aria-hidden />
              </button>
            )}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
