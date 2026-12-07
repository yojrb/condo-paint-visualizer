import { useState } from 'react'
import { Download, Loader2, X } from 'lucide-react'
import type { Combination, SavedCombination, Selection, Surface } from '../types'
import { PAINT_COLORS, findPaint } from '../data/paintColors'
import { BuildingPreview } from './BuildingPreview'
import { SelectedColors } from './SelectedColors'
import { sameCombo } from '../utils/urlState'
import type { ExportFormat } from '../utils/filenameUtils'
import { SURFACE_LABEL } from '../utils/selectionInfo'

interface Props {
  a: Combination
  b: Combination
  onChange: (side: 'a' | 'b', c: Combination) => void
  current: Combination
  saved: SavedCombination[]
  /** Added (non sample-card) colors to offer in the dropdowns. */
  extraIds: string[]
  render: (c: Combination) => ImageData | null
  onClose: () => void
  onExport: (format: ExportFormat) => Promise<void>
}

const ORIGINAL_COMBO: Combination = { walls: 'original', siding: 'original' }

function ColorSelect({ id, surface, value, onChange, extraIds }: { id: string; surface: Surface; value: Selection; onChange: (v: Selection) => void; extraIds: string[] }) {
  const added = extraIds.flatMap((x) => {
    const p = findPaint(x)
    return p && !p.curated ? [p] : []
  })
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600">
        {SURFACE_LABEL[surface]}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="select">
        <option value="original">Original Color</option>
        {PAINT_COLORS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ({p.code})
          </option>
        ))}
        {added.length > 0 && (
          <optgroup label="Added colors">
            {added.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.code})
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  )
}

function Panel({ side, label, combo, onChange, current, saved, render, extraIds }: { side: 'a' | 'b'; label: string; combo: Combination } & Pick<Props, 'current' | 'saved' | 'render' | 'extraIds'> & { onChange: (c: Combination) => void }) {
  const presets: { key: string; label: string; combo: Combination }[] = [
    { key: 'current', label: 'My current selection', combo: current },
    { key: 'original', label: 'Original photo (no changes)', combo: ORIGINAL_COMBO },
    ...saved.map((s) => ({ key: `saved:${s.id}`, label: `Saved: ${s.name}`, combo: { walls: s.walls, siding: s.siding } })),
  ]
  const match = presets.find((p) => sameCombo(p.combo, combo))
  const image = render(combo)
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-stone-200 bg-white p-3 sm:p-4">
      <h3 className="text-lg font-semibold">{label}</h3>
      <div>
        <label htmlFor={`cmp-${side}-preset`} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600">
          Start from
        </label>
        <select
          id={`cmp-${side}-preset`}
          className="select"
          value={match?.key ?? 'custom'}
          onChange={(e) => {
            const p = presets.find((x) => x.key === e.target.value)
            if (p) onChange({ ...p.combo })
          }}
        >
          {presets.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
          {!match && <option value="custom">Custom combination</option>}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <ColorSelect id={`cmp-${side}-walls`} surface="walls" value={combo.walls} onChange={(v) => onChange({ ...combo, walls: v })} extraIds={extraIds} />
        <ColorSelect id={`cmp-${side}-siding`} surface="siding" value={combo.siding} onChange={(v) => onChange({ ...combo, siding: v })} extraIds={extraIds} />
      </div>
      <div className="overflow-hidden rounded-lg">
        <BuildingPreview image={image} label={`${label}: buildings with the selected colors`} />
      </div>
      <SelectedColors combo={combo} compact />
    </div>
  )
}

export function ComparisonView({ a, b, onChange, current, saved, extraIds, render, onClose, onExport }: Props) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [busy, setBusy] = useState(false)
  return (
    <section id="compare" aria-labelledby="compare-heading" className="space-y-3 scroll-mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="compare-heading" className="text-xl font-semibold text-stone-900">
          Compare combinations
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="cmp-format" className="sr-only">
            File type
          </label>
          <select id="cmp-format" value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} className="select !w-auto">
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
          </select>
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onExport(format)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
            Export comparison
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            <X className="size-4" aria-hidden /> Close
          </button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel side="a" label="Option A" combo={a} onChange={(c) => onChange('a', c)} current={current} saved={saved} extraIds={extraIds} render={render} />
        <Panel side="b" label="Option B" combo={b} onChange={(c) => onChange('b', c)} current={current} saved={saved} extraIds={extraIds} render={render} />
      </div>
    </section>
  )
}
