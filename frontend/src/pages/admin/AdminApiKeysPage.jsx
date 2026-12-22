import { useEffect, useState } from 'react'
import { KeyRound, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import { BarChartCard } from '../../components/charts/DashboardCharts'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import { formatDateTime } from '../../utils/formatters'

export default function AdminApiKeysPage() {
  const [data, setData] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadUsage = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminService.getApiKeysUsage()
      setData(res)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load API keys and usage metrics.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadUsage()
  }, [])

  if (loading) return <LoadingSpinner label="Loading API key categories and usage limits..." />
  if (error) return <Alert type="error" message={error} />
  if (!data) return null

  const categories = data.categories || []
  const categoryNames = ['All', ...categories.map((c) => c.category)]
  const visibleCategories =
    selectedCategory === 'All'
      ? categories
      : categories.filter((c) => c.category === selectedCategory)

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary flex items-center gap-2">
            <KeyRound className="w-6 h-6 text-secondary" />
            <span>API Keys, Categories &amp; Usage Limits</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            View configured service credentials by category, live usage counts, and configured limits. Raw secret keys are masked.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadUsage}>
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Category Filter Menu */}
      <div className="flex flex-wrap gap-2">
        {categoryNames.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              selectedCategory === cat
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-ink-muted border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Usage Overview Bar Chart */}
      <BarChartCard
        title="Platform API & Service Usage"
        subtitle={`Updated ${formatDateTime(data.generated_at)}`}
        data={data.summary_chart || []}
      />

      {/* Category Cards */}
      <div className="space-y-5">
        {visibleCategories.map((group) => (
          <div
            key={group.category}
            className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-surface flex items-center justify-between">
              <h2 className="text-base font-bold text-primary">{group.category}</h2>
              <span className="text-xs font-semibold text-ink-subtle">
                {group.keys.length} {group.keys.length === 1 ? 'key' : 'keys'}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {group.keys.map((k) => {
                const pct = k.limit > 0 ? Math.min(100, Math.round((k.used / k.limit) * 100)) : 0
                const isActive = k.status !== 'Not Set'
                return (
                  <div key={k.key_name} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-primary">{k.key_name}</span>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            isActive
                              ? 'bg-success-50 text-success'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isActive ? (
                            <ShieldCheck className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {k.status}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted">
                        Value: <code className="bg-surface px-1.5 py-0.5 rounded">{k.masked_value}</code> • Config:{' '}
                        <span className="font-medium text-primary">{k.model}</span>
                      </p>
                    </div>

                    <div className="w-full md:w-72 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-primary">
                          Used: {k.used} / {k.limit}
                        </span>
                        <span className="text-ink-subtle">{pct}%</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 85 ? 'bg-red-500' : pct >= 60 ? 'bg-warning' : 'bg-secondary'
                          }`}
                          style={{ width: `${Math.max(k.used > 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-ink-subtle">Limit: {k.limit_unit}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
