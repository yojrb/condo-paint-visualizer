import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertCircle } from 'lucide-react'

type Tone = 'success' | 'error' | 'info'
interface ToastMsg {
  id: number
  text: string
  tone: Tone
}

const Ctx = createContext<(text: string, tone?: Tone) => void>(() => {})

export function useToast() {
  return useContext(Ctx)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const counter = useRef(0)
  const show = useCallback((text: string, tone: Tone = 'success') => {
    counter.current += 1
    setMsg({ id: counter.current, text, tone })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 4500)
  }, [])

  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 justify-center">
        {msg && (
          <div
            key={msg.id}
            className={`pointer-events-auto flex max-w-md items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${
              msg.tone === 'error' ? 'bg-red-700 text-white' : 'bg-stone-900 text-white'
            }`}
          >
            {msg.tone === 'error' ? <AlertCircle className="size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="size-4 shrink-0" aria-hidden />}
            {msg.text}
          </div>
        )}
      </div>
    </Ctx.Provider>
  )
}
