import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, PartyPopper, X } from 'lucide-react'

const ToastContext = createContext(null)

const TOAST_STYLES = {
  success: {
    ring: 'border-emerald-200 ring-4 ring-emerald-500/10',
    badge: 'bg-emerald-50 text-emerald-600 border border-emerald-200',
    title: 'text-emerald-950',
    button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    Icon: CheckCircle2,
  },
  celebrate: {
    ring: 'border-blue-200 ring-4 ring-secondary/15',
    badge: 'bg-gradient-to-br from-emerald-500 to-secondary text-white shadow-lg shadow-emerald-500/20',
    title: 'text-primary',
    button: 'bg-primary hover:bg-primary-700 text-white',
    Icon: PartyPopper,
  },
  error: {
    ring: 'border-red-200 ring-4 ring-red-500/10',
    badge: 'bg-red-50 text-red-600 border border-red-200',
    title: 'text-red-950',
    button: 'bg-red-600 hover:bg-red-700 text-white',
    Icon: AlertCircle,
  },
  warning: {
    ring: 'border-amber-200 ring-4 ring-amber-500/10',
    badge: 'bg-amber-50 text-amber-600 border border-amber-200',
    title: 'text-amber-950',
    button: 'bg-amber-600 hover:bg-amber-700 text-white',
    Icon: AlertTriangle,
  },
  info: {
    ring: 'border-blue-200 ring-4 ring-secondary/10',
    badge: 'bg-primary-50 text-secondary border border-blue-200',
    title: 'text-primary',
    button: 'bg-secondary hover:bg-secondary-600 text-white',
    Icon: Info,
  },
}

const CHEER_PAPERS = [
  { left: '6%', delay: '0s', duration: '2.5s', color: 'bg-emerald-500', w: 'w-2.5', h: 'h-4' },
  { left: '14%', delay: '0.25s', duration: '2.9s', color: 'bg-secondary', w: 'w-2', h: 'h-3.5' },
  { left: '22%', delay: '0.1s', duration: '2.4s', color: 'bg-amber-400', w: 'w-3', h: 'h-2.5' },
  { left: '30%', delay: '0.45s', duration: '3.1s', color: 'bg-pink-500', w: 'w-2', h: 'h-4' },
  { left: '38%', delay: '0.15s', duration: '2.7s', color: 'bg-violet-500', w: 'w-2.5', h: 'h-3' },
  { left: '46%', delay: '0.35s', duration: '2.6s', color: 'bg-sky-400', w: 'w-2', h: 'h-3.5' },
  { left: '54%', delay: '0.05s', duration: '2.8s', color: 'bg-emerald-400', w: 'w-3', h: 'h-2.5' },
  { left: '62%', delay: '0.3s', duration: '2.4s', color: 'bg-amber-500', w: 'w-2.5', h: 'h-4' },
  { left: '70%', delay: '0.18s', duration: '3.0s', color: 'bg-rose-500', w: 'w-2', h: 'h-3.5' },
  { left: '78%', delay: '0.4s', duration: '2.6s', color: 'bg-blue-500', w: 'w-3', h: 'h-2.5' },
  { left: '86%', delay: '0.12s', duration: '2.7s', color: 'bg-teal-400', w: 'w-2.5', h: 'h-4' },
  { left: '93%', delay: '0.28s', duration: '2.9s', color: 'bg-purple-500', w: 'w-2', h: 'h-3' },
  { left: '10%', delay: '0.6s', duration: '2.8s', color: 'bg-yellow-400', w: 'w-2.5', h: 'h-2.5' },
  { left: '26%', delay: '0.75s', duration: '2.5s', color: 'bg-emerald-500', w: 'w-2', h: 'h-4' },
  { left: '42%', delay: '0.55s', duration: '2.7s', color: 'bg-pink-400', w: 'w-2.5', h: 'h-3' },
  { left: '58%', delay: '0.8s', duration: '2.6s', color: 'bg-secondary', w: 'w-3', h: 'h-2.5' },
  { left: '74%', delay: '0.65s', duration: '2.9s', color: 'bg-orange-400', w: 'w-2', h: 'h-3.5' },
  { left: '90%', delay: '0.7s', duration: '2.5s', color: 'bg-indigo-500', w: 'w-2.5', h: 'h-4' },
]

let nextToastId = 1

export function ToastProvider({ children }) {
  const [activeToast, setActiveToast] = useState(null)
  const timerRef = useRef(null)

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setActiveToast(null)
  }, [])

  const showToast = useCallback(
    ({ type = 'success', title, message, celebrate = false, duration }) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
      const id = nextToastId++
      const resolvedTitle =
        title ||
        (celebrate
          ? 'Scholarship Applied!'
          : type === 'error'
          ? 'Action Failed'
          : type === 'warning'
          ? 'Notice'
          : type === 'info'
          ? 'Information'
          : 'Success')

      const timeoutMs = duration !== undefined ? duration : celebrate ? 6000 : 4200
      setActiveToast({ id, type, celebrate, title: resolvedTitle, message })

      if (timeoutMs > 0) {
        timerRef.current = window.setTimeout(() => {
          setActiveToast((curr) => (curr && curr.id === id ? null : curr))
        }, timeoutMs)
      }
      return id
    },
    [],
  )

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast])

  const styleKey = activeToast?.celebrate ? 'celebrate' : activeToast?.type || 'info'
  const cfg = TOAST_STYLES[styleKey] || TOAST_STYLES.info
  const Icon = cfg.Icon

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        activeToast &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            onClick={(e) => {
              if (e.target === e.currentTarget) dismissToast()
            }}
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 sm:p-6 bg-slate-900/45 backdrop-blur-xs"
          >
            <div
              className={`relative overflow-hidden bg-white rounded-3xl border shadow-2xl w-full max-w-md sm:max-w-lg p-7 sm:p-9 text-center animate-pop-in ${cfg.ring}`}
            >
              {activeToast.celebrate && (
                <div
                  aria-hidden="true"
                  data-testid="cheer-papers"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  {CHEER_PAPERS.map((paper, idx) => (
                    <span
                      key={idx}
                      style={{
                        left: paper.left,
                        top: '-14px',
                        animationDelay: paper.delay,
                        animationDuration: paper.duration,
                      }}
                      className={`absolute rounded-xs ${paper.w} ${paper.h} ${paper.color} animate-cheer-paper opacity-90`}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="absolute top-4 right-4 z-10 p-2 rounded-xl text-ink-subtle hover:bg-slate-100 hover:text-primary transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="relative z-10 flex flex-col items-center space-y-4">
                <div
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center ${cfg.badge}`}
                >
                  <Icon className="w-8 h-8 sm:w-10 sm:h-10" />
                </div>

                <div className="space-y-1.5">
                  {activeToast.celebrate && (
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                      Congratulations
                    </span>
                  )}
                  <h3 className={`text-xl sm:text-2xl font-extrabold ${cfg.title}`}>
                    {activeToast.title}
                  </h3>
                  {activeToast.message && (
                    <p className="text-sm sm:text-base text-ink-muted leading-relaxed max-w-sm mx-auto">
                      {activeToast.message}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={dismissToast}
                  className={`mt-2 px-6 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors ${cfg.button}`}
                >
                  {activeToast.celebrate ? 'Awesome, Continue' : 'Continue'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  )
}

const NOOP_TOAST = {
  showToast: () => {},
  dismissToast: () => {},
}

export function useToast() {
  return useContext(ToastContext) || NOOP_TOAST
}
