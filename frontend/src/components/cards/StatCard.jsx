import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'primary',
  to,
  onClick,
}) {
  const tones = {
    primary: 'bg-primary-50 text-primary',
    secondary: 'bg-secondary-50 text-secondary',
    success: 'bg-success-50 text-success',
    warning: 'bg-warning-50 text-amber-600',
    danger: 'bg-red-50 text-red-600',
  }

  const interactive = Boolean(to || onClick)
  const cardClasses = `bg-white rounded-2xl border border-slate-200 shadow-card p-5 flex items-start justify-between gap-3 min-w-0 transition-all duration-200 ${
    interactive
      ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md hover:border-secondary/60 group'
      : 'hover:-translate-y-0.5 hover:shadow-md hover:border-secondary/40'
  }`

  const inner = (
    <>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle mb-1 leading-snug break-words">
          {title}
        </p>
        <p className="text-2xl font-extrabold text-primary">{value}</p>
        {subtitle && (
          <p className="text-xs text-ink-muted mt-1 flex items-center gap-1 leading-snug break-words">
            <span className="break-words">{subtitle}</span>
            {interactive && (
              <ArrowUpRight className="w-3.5 h-3.5 text-secondary shrink-0 opacity-70 group-hover:opacity-100 transition-opacity" />
            )}
          </p>
        )}
      </div>
      {Icon && (
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
            tones[tone] || tones.primary
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={cardClasses} aria-label={`${title}: ${value}`}>
        {inner}
      </Link>
    )
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cardClasses} w-full text-left`}>
        {inner}
      </button>
    )
  }

  return <div className={cardClasses}>{inner}</div>
}
