import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import type { Combination } from '../types'
import type { ExportFormat } from '../utils/filenameUtils'
import { exportFilename } from '../utils/filenameUtils'
import { Dialog } from './Dialog'
import { SelectedColors } from './SelectedColors'

interface Props {
  open: boolean
  onClose: () => void
  combo: Combination
  viewingOriginal: boolean
  onExport: (format: ExportFormat, includeInfo: boolean) => Promise<void>
  title?: string
}

function Choice<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string
  name: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; hint: string }[]
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-stone-900">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sky-600 ${
              value === o.value ? 'border-stone-900 bg-stone-50 shadow-[0_0_0_1px_rgb(28_25_23)]' : 'border-stone-300'
            }`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1 accent-stone-900" />
            <span>
              <span className="block text-sm font-semibold">{o.label}</span>
              <span className="block text-xs text-stone-600">{o.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function ExportDialog({ open, onClose, combo, viewingOriginal, onExport, title = 'Export image' }: Props) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [content, setContent] = useState<'info' | 'photo'>('info')
  const [busy, setBusy] = useState(false)

  const run = async () => {
    setBusy(true)
    try {
      await onExport(format, content === 'info')
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={title} initialFocusSelector="[data-autofocus]">
      <div className="space-y-5">
        <div className="rounded-lg bg-stone-100 p-3">
          <p className="mb-2 text-xs font-medium text-stone-600">The exported image will show this combination:</p>
          <SelectedColors combo={combo} compact />
          {viewingOriginal && (
            <p className="mt-2 text-xs text-stone-700">
              You are currently viewing the original photo, but the export uses the colors selected above.
            </p>
          )}
        </div>
        <Choice
          legend="Content"
          name="export-content"
          value={content}
          onChange={setContent}
          options={[
            { value: 'info', label: 'Photo with paint details', hint: 'Adds a title, swatches, names and codes' },
            { value: 'photo', label: 'Photo only', hint: 'Just the recolored buildings' },
          ]}
        />
        <Choice
          legend="File type"
          name="export-format"
          value={format}
          onChange={setFormat}
          options={[
            { value: 'png', label: 'PNG', hint: 'Best quality (recommended)' },
            { value: 'jpg', label: 'JPG', hint: 'Smaller file for email' },
          ]}
        />
        <p className="break-all text-xs text-stone-500">File name: {exportFilename(combo, format, content === 'photo')}</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="button" onClick={run} disabled={busy} className="btn-primary" data-autofocus>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
            {busy ? 'Preparing…' : 'Download image'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
