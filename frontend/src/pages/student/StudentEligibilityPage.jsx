import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, RefreshCw, AlertTriangle, XCircle } from 'lucide-react'
import { module2Service } from '../../services/module2Service'
import { extractErrorMessage } from '../../services/api'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'

const STATUS_TABS = [
  'All',
  'Eligible',
  'Potentially eligible',
  'Insufficient information',
]

export default function StudentEligibilityPage() {
  const [results, setResults] = useState([])
  const [activeTab, setActiveTab] = useState('All')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const runCheck = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await module2Service.checkEligibility()
      setResults(data.results || [])
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to run eligibility verification.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runCheck()
  }, [])

  const visibleResults = results.filter((r) => r.status !== 'Not eligible')
  const filtered =
    activeTab === 'All'
      ? visibleResults
      : visibleResults.filter((r) => r.status === activeTab)

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Eligible Scholarships</h1>
          <p className="text-xs text-ink-muted mt-1">
            Showing scholarships that match or potentially match your profile (ineligible scholarships are excluded).
          </p>
        </div>
        <Button variant="primary" onClick={runCheck} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Recheck Eligibility</span>
        </Button>
      </div>

      {error && <Alert type="error" message={error} />}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const count =
            tab === 'All'
              ? visibleResults.length
              : visibleResults.filter((r) => r.status === tab).length
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                activeTab === tab
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white text-ink-muted border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab} ({count})
            </button>
          )
        })}
      </div>

      {loading ? (
        <LoadingSpinner label="Evaluating eligibility rules against your profile..." />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <p className="font-bold text-primary">No scholarships in "{activeTab}"</p>
          <p className="text-xs text-ink-muted">
            If your profile is incomplete, update your academic and income details to unlock full deterministic classification.
          </p>
          <Link to="/student/profile" className="inline-block text-xs font-bold text-secondary hover:underline">
            Update My Profile &rarr;
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.scholarship_id}
              className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-primary">{item.scholarship_name}</h2>
                  <p className="text-xs text-ink-muted mt-0.5">{item.explanation}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-primary-50 text-primary">
                    {item.match_score}% Rules Matched
                  </span>
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full ${
                      item.status === 'Eligible'
                        ? 'bg-success-50 text-success'
                        : item.status === 'Not eligible'
                        ? 'bg-red-50 text-red-700'
                        : item.status === 'Insufficient information'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-secondary-50 text-secondary'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-success-50/50 border border-green-100 rounded-xl p-3 space-y-1">
                  <p className="font-bold text-success flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Matched Rules
                  </p>
                  {item.matched_rules?.length ? (
                    item.matched_rules.map((r, i) => <p key={i} className="text-ink-muted">• {r}</p>)
                  ) : (
                    <p className="text-ink-subtle">None verified yet</p>
                  )}
                </div>

                <div className="bg-red-50/50 border border-red-100 rounded-xl p-3 space-y-1">
                  <p className="font-bold text-red-700 flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> Unmet Rules
                  </p>
                  {item.failed_rules?.length ? (
                    item.failed_rules.map((r, i) => <p key={i} className="text-red-700">• {r}</p>)
                  ) : (
                    <p className="text-ink-subtle">No failing rules</p>
                  )}
                </div>

                <div className="bg-amber-50/60 border border-amber-100 rounded-xl p-3 space-y-1">
                  <p className="font-bold text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing Profile Fields
                  </p>
                  {item.missing_fields?.length ? (
                    <>
                      <p className="text-amber-900">{item.missing_fields.join(', ')}</p>
                      <Link to="/student/profile" className="font-bold text-secondary hover:underline block pt-1">
                        Fill Missing Fields &rarr;
                      </Link>
                    </>
                  ) : (
                    <p className="text-ink-subtle">All required fields provided</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
