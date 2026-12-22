import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useToast } from '../../context/ToastContext'

export default function ThemeModeSelector({ compact = false }) {
  const { theme, setTheme } = useTheme()
  const { showToast } = useToast()

  const handleSelect = (mode) => {
    if (theme === mode) return
    setTheme(mode)
    showToast?.({
      type: 'success',
      title: mode === 'dark' ? 'Dark Mode Enabled' : 'Day Mode Enabled',
      message:
        mode === 'dark'
          ? 'Switched display appearance to Dark Mode.'
          : 'Switched display appearance to Day Mode.',
    })
  }

  return (
    <div className="space-y-2.5" data-testid="theme-mode-selector">
      {!compact && (
        <div>
          <h2 className="text-sm font-bold text-primary">Display Theme (Day / Dark Mode)</h2>
          <p className="text-xs text-ink-muted">
            Switch between bright Day Mode and low-glare Dark Mode across your entire portal.
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleSelect('day')}
          aria-pressed={theme === 'day'}
          className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
            theme === 'day'
              ? 'border-secondary bg-secondary-50/80 ring-2 ring-secondary/20'
              : 'border-slate-200 bg-surface hover:border-secondary/50'
          }`}
        >
          <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-primary">Day Mode</p>
            <p className="text-[11px] text-ink-muted">Clean bright daytime appearance</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelect('dark')}
          aria-pressed={theme === 'dark'}
          className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
            theme === 'dark'
              ? 'border-white bg-black text-white ring-2 ring-white/40'
              : 'border-slate-200 bg-surface hover:border-secondary/50'
          }`}
        >
          <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-white/25 text-white flex items-center justify-center shrink-0">
            <Moon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-primary">Dark Mode</p>
            <p className="text-[11px] text-ink-muted">Black screen with crisp white text</p>
          </div>
        </button>
      </div>
    </div>
  )
}
