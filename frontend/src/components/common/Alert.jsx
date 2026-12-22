import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export default function Alert({ type = 'info', title, message, onClose, className = '' }) {
  if (!message && !title) return null

  const styles = {
    error: 'bg-red-50 border-red-200 text-red-800',
    success: 'bg-success-50 border-green-200 text-green-800',
    warning: 'bg-warning-50 border-amber-200 text-amber-800',
    info: 'bg-secondary-50 border-blue-200 text-primary',
  }

  const Icon = type === 'error' ? AlertCircle : type === 'success' ? CheckCircle2 : Info

  return (
    <div className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${styles[type] || styles.info} ${className}`}>
      <Icon className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="flex-1">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        {message && <p className="leading-relaxed">{message}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-current/70 hover:text-current p-0.5"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
