import { ArrowLeftRight, Bookmark, Columns2, Download, Link2, RotateCcw, Share2 } from 'lucide-react'

interface Props {
  onExport: () => void
  onSave: () => void
  onShare: () => void
  onCopyLink: () => void
  onCompare: () => void
  onSwap: () => void
  onReset: () => void
  disabled?: boolean
  isOriginal: boolean
}

export function ActionToolbar({ onExport, onSave, onShare, onCopyLink, onCompare, onSwap, onReset, disabled, isOriginal }: Props) {
  return (
    <div className="space-y-2">
      <button type="button" className="btn-primary w-full !py-3 !text-base" onClick={onExport} disabled={disabled}>
        <Download className="size-5" aria-hidden /> Export image
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-secondary" onClick={onSave} disabled={disabled}>
          <Bookmark className="size-4" aria-hidden /> Save
        </button>
        <button type="button" className="btn-secondary" onClick={onCompare} disabled={disabled}>
          <Columns2 className="size-4" aria-hidden /> Compare
        </button>
        <button type="button" className="btn-secondary" onClick={onShare} disabled={disabled}>
          <Share2 className="size-4" aria-hidden /> Share
        </button>
        <button type="button" className="btn-secondary" onClick={onCopyLink} disabled={disabled}>
          <Link2 className="size-4" aria-hidden /> Copy link
        </button>
        <button type="button" className="btn-secondary" onClick={onSwap} disabled={disabled} title="Swap the wall and siding colors">
          <ArrowLeftRight className="size-4" aria-hidden /> Swap colors
        </button>
        <button type="button" className="btn-secondary" onClick={onReset} disabled={disabled || isOriginal} title="Return both surfaces to the original colors">
          <RotateCcw className="size-4" aria-hidden /> Reset
        </button>
      </div>
    </div>
  )
}
