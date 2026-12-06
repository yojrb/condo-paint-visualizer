import { useState } from 'react'
import { Eye, EyeOff, Maximize, Minimize, X } from 'lucide-react'
import type { Combination } from '../types'
import { Dialog } from './Dialog'
import { BuildingPreview } from './BuildingPreview'
import { SelectedColors } from './SelectedColors'

interface Props {
  open: boolean
  onClose: () => void
  proposed: ImageData | null
  original: ImageData | null
  combo: Combination
  showOriginal: boolean
  onToggleOriginal: () => void
}

export function FullscreenPreview({ open, onClose, proposed, original, combo, showOriginal, onToggleOriginal }: Props) {
  const [actualSize, setActualSize] = useState(false)
  return (
    <Dialog open={open} onClose={onClose} title="Enlarged preview" fullscreen initialFocusSelector="[data-autofocus]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2 sm:px-4">
        <div className="mr-auto flex items-center gap-2 text-sm font-semibold">
          <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${showOriginal ? 'bg-amber-300 text-stone-900' : 'bg-emerald-300 text-stone-900'}`}>
            {showOriginal ? 'Original photo' : 'Proposed colors'}
          </span>
        </div>
        <button type="button" className="btn-dark" onClick={onToggleOriginal} aria-pressed={showOriginal}>
          {showOriginal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          {showOriginal ? 'Show proposed' : 'View original'}
        </button>
        <button type="button" className="btn-dark" onClick={() => setActualSize((v) => !v)} aria-pressed={actualSize}>
          {actualSize ? <Minimize className="size-4" aria-hidden /> : <Maximize className="size-4" aria-hidden />}
          {actualSize ? 'Fit to screen' : 'Actual size'}
        </button>
        <button type="button" className="btn-dark" onClick={onClose} data-autofocus>
          <X className="size-4" aria-hidden /> Close
        </button>
      </div>
      <div className={`min-h-0 flex-1 ${actualSize ? 'overflow-auto' : 'grid place-items-center overflow-hidden p-2'}`}>
        <BuildingPreview
          image={showOriginal ? original : proposed}
          label={showOriginal ? 'Original photograph of the buildings' : 'Buildings with the proposed paint colors'}
          className={actualSize ? '!w-[1280px] max-w-none' : 'max-h-full object-contain'}
        />
      </div>
      <div className="border-t border-white/10 bg-white px-4 py-3 text-stone-900">
        <SelectedColors combo={combo} compact />
      </div>
    </Dialog>
  )
}
