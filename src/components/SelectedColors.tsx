import type { Combination, Surface } from '../types'
import { selectionInfo, SURFACE_LABEL } from '../utils/selectionInfo'

interface Props {
  combo: Combination
  compact?: boolean
}

export function ColorChip({ hex, original, size = 'md' }: { hex: string; original?: boolean; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-md ring-1 ring-stone-900/20 ${size === 'sm' ? 'size-7' : 'size-10'}`}
      style={{
        backgroundColor: hex,
        backgroundImage: original ? 'repeating-linear-gradient(135deg, rgba(255,255,255,.55) 0 3px, transparent 3px 9px)' : undefined,
      }}
    />
  )
}

function Row({ surface, combo, compact }: { surface: Surface; combo: Combination; compact?: boolean }) {
  const info = selectionInfo(combo[surface], surface)
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ColorChip hex={info.hex} original={info.isOriginal} size={compact ? 'sm' : 'md'} />
      <div className="min-w-0">
        <div className="text-[0.7rem] font-semibold uppercase tracking-wider text-stone-500">{SURFACE_LABEL[surface]}</div>
        <div className={`font-semibold leading-snug text-stone-900 ${compact ? 'text-sm' : ''}`}>{info.name}</div>
        <div className="text-sm text-stone-600">{info.code}</div>
      </div>
    </div>
  )
}

/** Wall + siding summary shown beneath every preview. */
export function SelectedColors({ combo, compact }: Props) {
  return (
    <div className={`grid grid-cols-2 gap-3 ${compact ? '' : 'sm:gap-6'}`}>
      <Row surface="walls" combo={combo} compact={compact} />
      <Row surface="siding" combo={combo} compact={compact} />
    </div>
  )
}
