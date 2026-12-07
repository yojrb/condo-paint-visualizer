import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Eye, EyeOff, Loader2, Maximize2 } from 'lucide-react'
import type { Combination, Selection, Surface } from '../types'
import { DEFAULT_RENDER_CONFIG, cloneConfig, type RenderConfig } from '../data/renderConfig'
import { usePaintRenderer } from '../hooks/usePaintRenderer'
import { useSavedCombinations } from '../hooks/useSavedCombinations'
import { useCustomColors } from '../hooks/useCustomColors'
import { extraColorIds } from '../utils/customColors'
import { useInitialUrlState, useSyncUrl } from '../hooks/useShareableUrl'
import { buildShareUrl, sameCombo } from '../utils/urlState'
import { comparisonFilename, exportFilename, type ExportFormat } from '../utils/filenameUtils'
import { canvasToBlob, composeComparisonExport, composeSingleExport, downloadBlob } from '../utils/exportImage'
import { copyText, shareLink } from '../utils/share'
import { BuildingPreview } from './BuildingPreview'
import { ColorSelector } from './ColorSelector'
import { AddColorForm } from './AddColorForm'
import { SelectedColors } from './SelectedColors'
import { ActionToolbar } from './ActionToolbar'
import { ExportDialog } from './ExportDialog'
import { FullscreenPreview } from './FullscreenPreview'
import { SavedCombinations } from './SavedCombinations'
import { ComparisonView } from './ComparisonView'
import { MaskDebugView } from './MaskDebugView'
import { useToast } from './Toast'

const ORIGINAL: Combination = { walls: 'original', siding: 'original' }

export const DISCLAIMER =
  'Digital color simulation. Actual paint appearance may vary depending on lighting, surface materials, paint finish and screen settings. Please refer to physical paint samples before making a final selection.'

export function PaintVisualizer() {
  const initial = useInitialUrlState()
  const toast = useToast()
  const [config, setConfig] = useState<RenderConfig>(() => cloneConfig(DEFAULT_RENDER_CONFIG))
  const renderer = usePaintRenderer(config)
  const savedApi = useSavedCombinations()
  const customColors = useCustomColors()

  const [combo, setCombo] = useState<Combination>(initial.combo)
  const [showOriginal, setShowOriginal] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [exportCombo, setExportCombo] = useState<Combination | null>(null)
  const [compare, setCompare] = useState<{ a: Combination; b: Combination } | null>(null)
  const compareRef = useRef<HTMLDivElement>(null)

  useSyncUrl(combo)

  useEffect(() => {
    if (initial.invalid.length) {
      toast(`The link contained a color code we don't recognize (${initial.invalid.join(', ')}), so the original color is shown instead.`, 'error')
    }
    // run once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ready = renderer.status === 'ready'
  const isAllOriginal = sameCombo(combo, ORIGINAL)
  const proposedImage = ready ? renderer.render(combo) : null
  const originalImage = ready ? renderer.render(ORIGINAL) : null
  const displayOriginal = showOriginal && !isAllOriginal

  const setSurface = (surface: Surface) => (value: Selection) => {
    setCombo((c) => ({ ...c, [surface]: value }))
    setShowOriginal(false)
  }

  const doExport = useCallback(
    async (c: Combination, format: ExportFormat, includeInfo: boolean) => {
      const img = renderer.render(c)
      if (!img) throw new Error('not ready')
      try {
        const canvas = composeSingleExport({ image: img, combo: c, includeInfo })
        const blob = await canvasToBlob(canvas, format)
        downloadBlob(blob, exportFilename(c, format, !includeInfo))
        toast('Image downloaded.')
      } catch {
        toast('Sorry, the image could not be created in this browser. Please try again or use a different browser.', 'error')
      }
    },
    [renderer, toast],
  )

  const doCompareExport = async (format: ExportFormat) => {
    if (!compare) return
    const ia = renderer.render(compare.a)
    const ib = renderer.render(compare.b)
    if (!ia || !ib) return
    try {
      const canvas = composeComparisonExport({
        a: { image: ia, combo: compare.a, label: 'Option A' },
        b: { image: ib, combo: compare.b, label: 'Option B' },
      })
      downloadBlob(await canvasToBlob(canvas, format), comparisonFilename(compare.a, compare.b, format))
      toast('Comparison image downloaded.')
    } catch {
      toast('Sorry, the comparison image could not be created in this browser.', 'error')
    }
  }

  const shareUrl = (c: Combination) => buildShareUrl(window.location, c)

  const onCopyLink = async (c: Combination) => {
    const ok = await copyText(shareUrl(c))
    toast(ok ? 'Link copied. Paste it into an email or message to share this combination.' : `Copy failed. Link: ${shareUrl(c)}`, ok ? 'success' : 'error')
  }

  const onShare = async () => {
    const res = await shareLink(shareUrl(combo), 'Condo Paint Visualizer', 'Take a look at this exterior paint combination for our buildings:')
    if (res === 'copied') toast('Link copied. Paste it into an email or message to share this combination.')
    if (res === 'failed') toast(`Sharing is not available here. Link: ${shareUrl(combo)}`, 'error')
  }

  const onSave = () => {
    const res = savedApi.add(combo)
    if (res.status === 'duplicate') toast(`Already saved as “${res.item.name}”.`)
    else if (!res.persisted) toast('Saved for now, but your browser is blocking storage so it will be lost when you leave.', 'error')
    else toast(`Saved as “${res.item.name}”.`)
  }

  const openCompare = (b?: Combination) => {
    const fallbackB = savedApi.saved.find((s) => !sameCombo(s, combo)) ?? ORIGINAL
    setCompare({ a: { ...combo }, b: b ? { walls: b.walls, siding: b.siding } : { walls: fallbackB.walls, siding: fallbackB.siding } })
    requestAnimationFrame(() => compareRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const removeCustomColor = (id: string) => {
    customColors.remove(id)
    if (combo.walls === id || combo.siding === id) {
      setCombo((c) => ({ walls: c.walls === id ? 'original' : c.walls, siding: c.siding === id ? 'original' : c.siding }))
      toast('Color removed. That surface is back to its original color.')
    }
  }

  const extraIds = extraColorIds(customColors.ids, combo, ...(compare ? [compare.a, compare.b] : []))

  const statusBadge = isAllOriginal ? 'Original photo' : displayOriginal ? 'Original photo' : 'Proposed colors'

  return (
    <main className="mx-auto max-w-[1500px] space-y-8 px-4 py-5 sm:px-6 lg:py-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(340px,3fr)] lg:gap-6">
        {/* ------------------------------------------------------- preview */}
        <section aria-label="Building preview" className="min-w-0 space-y-3">
          <div className="relative overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-stone-200">
            {renderer.status === 'error' ? (
              <div role="alert" className="flex aspect-[4/3] flex-col items-center justify-center gap-3 p-6 text-center">
                <AlertTriangle className="size-10 text-amber-600" aria-hidden />
                <p className="text-lg font-semibold">{renderer.error?.message}</p>
                <p className="max-w-md text-stone-600">Please check your internet connection and reload the page. If the problem continues, try a different browser.</p>
                {initial.debug && <pre className="max-w-full overflow-auto text-left text-xs text-red-800">{renderer.error?.detail}</pre>}
                <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>
                  Reload page
                </button>
              </div>
            ) : !ready ? (
              <div className="flex aspect-[4/3] items-center justify-center gap-3 bg-stone-200 text-stone-700" role="status" aria-live="polite">
                <Loader2 className="size-6 animate-spin" aria-hidden /> Loading building photographs…
              </div>
            ) : (
              <button type="button" onClick={() => setFullscreen(true)} className="block w-full cursor-zoom-in focus-visible:outline-3 focus-visible:outline-sky-600" aria-label="Enlarge preview">
                <BuildingPreview
                  image={displayOriginal ? originalImage : proposedImage}
                  label={displayOriginal || isAllOriginal ? 'Original photographs of the condominium buildings' : 'Condominium buildings shown with the selected paint colors'}
                />
              </button>
            )}
            {ready && (
              <span
                className={`pointer-events-none absolute left-3 top-3 rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide shadow ${
                  statusBadge === 'Original photo' ? 'bg-white/95 text-stone-900' : 'bg-stone-900/90 text-white'
                }`}
                aria-hidden
              >
                {statusBadge}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0 flex-1">
              <h2 className="sr-only">Current combination</h2>
              <SelectedColors combo={combo} />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-secondary flex-1 xl:flex-none"
                onClick={() => setShowOriginal((v) => !v)}
                aria-pressed={displayOriginal}
                disabled={!ready || isAllOriginal}
              >
                {displayOriginal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                {displayOriginal ? 'Show proposed' : 'View original'}
              </button>
              <button type="button" className="btn-secondary flex-1 xl:flex-none" onClick={() => setFullscreen(true)} disabled={!ready}>
                <Maximize2 className="size-4" aria-hidden /> Full screen
              </button>
            </div>
          </div>
          {displayOriginal && (
            <p className="text-sm text-stone-600" role="status">
              Showing the original photo. Your selected colors are kept — press <strong>Show proposed</strong> to return.
            </p>
          )}
        </section>

        {/* ------------------------------------------------------- controls */}
        <section aria-label="Paint selection" className="min-w-0 space-y-5">
          {/* Compact sticky preview so phone users see changes while scrolling the swatches */}
          {ready && (
            <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 overflow-hidden border-b border-stone-200 bg-stone-100/95 px-4 py-2 backdrop-blur lg:hidden">
              <div className="w-24 shrink-0 overflow-hidden rounded-md ring-1 ring-stone-300 sm:w-40">
                <BuildingPreview image={proposedImage} label="Small preview of the selected colors" />
              </div>
              <div className="min-w-0 flex-1">
                <SelectedColors combo={combo} compact />
              </div>
            </div>
          )}
          <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
            <ActionToolbar
              disabled={!ready}
              isOriginal={isAllOriginal}
              onExport={() => setExportCombo(combo)}
              onSave={onSave}
              onShare={onShare}
              onCopyLink={() => onCopyLink(combo)}
              onCompare={() => openCompare()}
              onSwap={() => setCombo((c) => ({ walls: c.siding, siding: c.walls }))}
              onReset={() => {
                setCombo(ORIGINAL)
                setShowOriginal(false)
              }}
            />
          </div>
          <div className="space-y-6 rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
            <ColorSelector surface="walls" value={combo.walls} onChange={setSurface('walls')} extraIds={extraIds} onRemoveExtra={removeCustomColor} />
            <ColorSelector surface="siding" value={combo.siding} onChange={setSurface('siding')} extraIds={extraIds} onRemoveExtra={removeCustomColor} />
            <AddColorForm
              onUse={(paint, surface) => {
                customColors.add(paint.id)
                setSurface(surface)(paint.id)
                toast(`${paint.name} (${paint.code}) is now on the ${surface}.`)
              }}
            />
          </div>
        </section>
      </div>

      {compare && (
        <div ref={compareRef}>
          <ComparisonView
            a={compare.a}
            b={compare.b}
            onChange={(side, c) => setCompare((s) => (s ? { ...s, [side]: c } : s))}
            current={combo}
            saved={savedApi.saved}
            extraIds={extraIds}
            render={renderer.render}
            onClose={() => setCompare(null)}
            onExport={doCompareExport}
          />
        </div>
      )}

      <SavedCombinations
        saved={savedApi.saved}
        current={combo}
        storageAvailable={savedApi.storageAvailable}
        thumbnail={renderer.thumbnail}
        version={renderer.version}
        onLoad={(s) => {
          setCombo({ walls: s.walls, siding: s.siding })
          setShowOriginal(false)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        onRename={savedApi.rename}
        onDelete={(id) => {
          savedApi.remove(id)
          toast('Combination deleted.')
        }}
        onExport={(s) => setExportCombo({ walls: s.walls, siding: s.siding })}
        onCompare={(s) => openCompare(s)}
        onCopyLink={(s) => onCopyLink(s)}
      />

      {initial.debug && (
        <MaskDebugView assets={renderer.assets} scene={renderer.scene} overlap={renderer.overlap} error={renderer.error} config={config} onConfigChange={setConfig} />
      )}

      <footer className="border-t border-stone-200 pt-4 pb-8 text-sm text-stone-600">
        <p>{DISCLAIMER}</p>
        <p className="mt-2">
          Paint names, codes and digital color values: HGTV Home by Sherwin-Williams and Sherwin-Williams. This independent community tool is not affiliated with or endorsed by
          Sherwin-Williams.
        </p>
      </footer>

      <ExportDialog
        open={exportCombo !== null}
        onClose={() => setExportCombo(null)}
        combo={exportCombo ?? combo}
        viewingOriginal={displayOriginal && exportCombo !== null && sameCombo(exportCombo, combo)}
        onExport={(format, info) => doExport(exportCombo ?? combo, format, info)}
      />
      <FullscreenPreview
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        proposed={proposedImage}
        original={originalImage}
        combo={combo}
        showOriginal={displayOriginal}
        onToggleOriginal={() => setShowOriginal((v) => !v)}
      />
    </main>
  )
}
