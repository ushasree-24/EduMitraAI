import { Loader2 } from 'lucide-react'

export default function LoadingSpinner({ label = 'Loading...', size = 'md' }) {
  const sizeClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6'
  return (
    <div className="flex items-center justify-center py-8">
      <div className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-white border border-blue-100 shadow-sm text-primary">
        <Loader2 className={`${sizeClass} animate-spin text-secondary`} />
        <span className="text-sm font-semibold">{label}</span>
      </div>
    </div>
  )
}
