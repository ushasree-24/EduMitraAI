import { Sparkles, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function ComingSoonPanel({
  title,
  moduleNumber,
  description,
  capabilities = [],
  backTo = '/student/dashboard',
  backLabel = 'Back to Dashboard',
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-8 max-w-3xl">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-50 text-secondary text-xs font-semibold mb-4">
        <Sparkles className="w-3.5 h-3.5" />
        <span>Coming Soon — Scheduled for Module {moduleNumber}</span>
      </div>
      <h2 className="text-2xl font-bold text-primary mb-2">{title}</h2>
      <p className="text-ink-muted leading-relaxed mb-6">{description}</p>

      {capabilities.length > 0 && (
        <div className="bg-surface rounded-xl border border-slate-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-primary uppercase tracking-wider mb-3">
            Planned Architectural Capabilities
          </h3>
          <ul className="space-y-2 text-sm text-ink-muted">
            {capabilities.map((cap) => (
              <li key={cap} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-2 shrink-0" />
                <span>{cap}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        to={backTo}
        className="inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:text-secondary-700"
      >
        <span>{backLabel}</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  )
}
