export default function FeatureCard({ icon: Icon, title, description, badge, onLearnMore }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between hover:-translate-y-0.5 transition-transform duration-150">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary flex items-center justify-center">
            <Icon className="w-5 h-5" />
          </div>
          {badge && (
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-secondary-50 text-secondary">
              {badge}
            </span>
          )}
        </div>
        <h3 className="text-lg font-bold text-primary mb-2">{title}</h3>
        <p className="text-sm text-ink-muted leading-relaxed">{description}</p>
      </div>
      {onLearnMore && (
        <button
          type="button"
          onClick={onLearnMore}
          className="mt-4 text-left text-sm font-semibold text-secondary hover:text-secondary-700"
        >
          Learn More →
        </button>
      )}
    </div>
  )
}
