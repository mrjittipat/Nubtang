import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'

interface ToastItem {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
  tone: 'default' | 'error'
}

interface ToastApi {
  show: (message: string, opts?: { actionLabel?: string; onAction?: () => void; tone?: 'default' | 'error'; ms?: number }) => void
}

const Ctx = createContext<ToastApi>({ show: () => {} })

export function ToastProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const dismiss = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id))

  const show = useCallback<ToastApi['show']>((message, opts = {}) => {
    const id = ++seq.current
    setItems((xs) => [...xs.slice(-1), { id, message, actionLabel: opts.actionLabel, onAction: opts.onAction, tone: opts.tone ?? 'default' }])
    setTimeout(() => dismiss(id), opts.ms ?? 4000)
  }, [])

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(104px+env(safe-area-inset-bottom))] z-[60] mx-auto flex w-full max-w-[480px] flex-col items-center gap-2 px-4 lg:bottom-8 ${user ? 'lg:left-60' : ''}`}
      >
        {items.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`anim-toast pointer-events-auto flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-4 py-2 text-[15px] shadow-lg ${
              t.tone === 'error' ? 'bg-expense text-white' : 'bg-choco text-white'
            }`}
          >
            <span className="flex-1">{t.message}</span>
            {t.actionLabel && (
              <button
                type="button"
                className="min-h-[44px] rounded-xl px-3 font-semibold text-coin"
                onClick={() => {
                  t.onAction?.()
                  dismiss(t.id)
                }}
              >
                {t.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
