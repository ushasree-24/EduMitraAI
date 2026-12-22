export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary flex items-center justify-center mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-lg font-bold text-primary mb-1.5">{title}</h3>
      <p className="text-sm text-ink-muted max-w-md mb-5 leading-relaxed">{description}</p>
      {action}
    </div>
  )
}
