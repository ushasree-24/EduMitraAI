import { useContext, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ShieldCheck,
  CheckCircle2,
  Calendar,
  UserCheck,
  Search,
  FileUp,
  Bot,
  Activity,
  ArrowRight,
  Bookmark,
  ClipboardList,
  Send,
} from 'lucide-react'
import { studentService } from '../../services/studentService'
import { module2Service } from '../../services/module2Service'
import { extractErrorMessage } from '../../services/api'
import { AuthContext } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import StudentAvatar from '../../components/common/StudentAvatar'
import StatCard from '../../components/cards/StatCard'
import ScholarshipCard from '../../components/cards/ScholarshipCard'
import {
  BarChartCard,
  LineAreaGraph,
  PieDonutChart,
} from '../../components/charts/DashboardCharts'
import {
  DocumentChecklistModal,
  EligibilityModal,
  ScholarshipDetailModal,
} from '../../components/modals/ScholarshipActionModals'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import EmptyState from '../../components/common/EmptyState'
import { formatDate, formatDateTime } from '../../utils/formatters'

const APP_STATUS_COLORS = {
  'Not started': '#64748B',
  'Preparing documents': '#F59E0B',
  'Ready to apply': '#0EA5E9',
  Applied: '#2563EB',
  'Under review': '#8B5CF6',
  Approved: '#16A34A',
  Rejected: '#EF4444',
}

export default function StudentDashboardPage() {
  const navigate = useNavigate()
  const auth = useContext(AuthContext)
  const profilePhotoUrl = auth?.profilePhotoUrl || ''
  const { showToast } = useToast()
  const [data, setData] = useState(null)
  const [savedIds, setSavedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quickPrompt, setQuickPrompt] = useState('')

  const [detailItem, setDetailItem] = useState(null)
  const [eligResult, setEligResult] = useState(null)
  const [checklistResult, setChecklistResult] = useState(null)
  const [toast, setToast] = useState('')

  const loadDashboard = async () => {
    setLoading(true)
    try {
      const [res, savedRes] = await Promise.all([
        studentService.getDashboard(),
        module2Service.getSavedScholarships().catch(() => ({ items: [] })),
      ])
      setData(res)
      setSavedIds(new Set((savedRes.items || []).map((s) => s.id)))
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load student dashboard.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const handleToggleSave = async (scholarship) => {
    try {
      if (savedIds.has(scholarship.id)) {
        await module2Service.unsaveScholarship(scholarship.id)
        setSavedIds((prev) => {
          const next = new Set(prev)
          next.delete(scholarship.id)
          return next
        })
        const removedMsg = `Removed "${scholarship.scholarship_name}" from saved scholarships.`
        setToast(removedMsg)
        showToast({ type: 'info', title: 'Scholarship Unsaved', message: removedMsg })
      } else {
        await module2Service.saveScholarship(scholarship.id)
        setSavedIds((prev) => new Set(prev).add(scholarship.id))
        const savedMsg = `Saved "${scholarship.scholarship_name}".`
        setToast(savedMsg)
        showToast({ type: 'success', title: 'Scholarship Saved', message: savedMsg })
      }
      const dash = await studentService.getDashboard()
      setData(dash)
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to update saved scholarship.')
      setError(msg)
      showToast({ type: 'error', title: 'Action Failed', message: msg })
    }
  }

  const handleCheckEligibility = async (scholarship) => {
    try {
      const res = await module2Service.checkEligibility(scholarship.id)
      if (res.results?.length) setEligResult(res.results[0])
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to check eligibility.'))
    }
  }

  const handleCheckDocuments = async (scholarship) => {
    try {
      const res = await module2Service.getDocumentChecklist(scholarship.id)
      setChecklistResult(res)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load document checklist.'))
    }
  }

  const handleTrackApplication = async (scholarship) => {
    try {
      await module2Service.createApplication({
        scholarship_id: scholarship.id,
        status: 'Preparing documents',
      })
      const addedMsg = `Added "${scholarship.scholarship_name}" to Application Tracker.`
      setToast(addedMsg)
      showToast({ type: 'success', celebrate: true, title: 'Scholarship Applied!', message: addedMsg })
      const dash = await studentService.getDashboard()
      setData(dash)
    } catch {
      // Non-blocking when opening official URL
    }
  }

  if (loading) return <LoadingSpinner label="Loading your student dashboard..." />
  if (error) return <Alert type="error" message={error} />
  if (!data) return null

  const overview = data.eligibility_overview || {
    eligible: 0,
    potentially_eligible: 0,
    insufficient_information: 0,
    not_eligible: 0,
  }

  const appliedPieData = Object.entries(data.application_status_breakdown || {}).map(
    ([label, value]) => ({
      label,
      value,
      color: APP_STATUS_COLORS[label] || '#2563EB',
    })
  )

  const eligibilityBarData = [
    { label: 'Eligible', value: overview.eligible || 0, color: '#16A34A' },
    { label: 'Potential', value: overview.potentially_eligible || 0, color: '#2563EB' },
    { label: 'Needs Info', value: overview.insufficient_information || 0, color: '#F59E0B' },
    { label: 'Not Eligible', value: overview.not_eligible || 0, color: '#EF4444' },
  ]

  const deadlineGraphData = (data.upcoming_deadlines || []).map((d) => ({
    label: d.scholarship_name.slice(0, 14),
    value:
      typeof d.days_left === 'number'
        ? d.days_left
        : Math.max(
            0,
            Math.round((new Date(d.application_deadline) - new Date()) / (1000 * 60 * 60 * 24))
          ),
  }))

  return (
    <div className="space-y-8 animate-fade-in">
      {toast && <Alert type="success" message={toast} onClose={() => setToast('')} />}

      {/* Welcome & Profile Completion Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 flex-1">
          <StudentAvatar name={data.student_name} photoUrl={profilePhotoUrl} size="lg" />
          <div className="space-y-2 flex-1">
            <h2 className="text-xl font-extrabold text-primary">Hello, {data.student_name}</h2>
            <div className="flex items-center justify-between max-w-md">
              <span className="text-xs font-bold text-ink-muted">Profile Completion</span>
              <span className="text-xs font-extrabold text-secondary">{data.profile_completion}%</span>
            </div>
            <div className="w-full max-w-md h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-secondary rounded-full transition-all duration-300"
                style={{ width: `${data.profile_completion}%` }}
              />
            </div>
            <p className="text-xs text-ink-muted">
              {data.profile_completion < 100
                ? 'Add your course, CGPA, family income, and state so we can match you accurately.'
                : 'Your profile is complete and ready for scholarship matching.'}
            </p>
          </div>
        </div>

        {/* Quick AI Assistant Launcher */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const q = quickPrompt.trim() || 'I want to apply for a scholarship.'
            navigate(`/student/assistant?q=${encodeURIComponent(q)}`)
          }}
          className="flex-1 max-w-xl bg-primary-50/70 border border-blue-100 rounded-2xl p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
              <Bot className="w-4 h-4 text-secondary" />
              AI Scholarship Assistant
            </span>
            <Link to="/student/assistant" className="text-xs font-semibold text-secondary hover:underline">
              Open Full Chat &rarr;
            </Link>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder='Ask e.g. "Find scholarships for engineering students"'
              className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs text-ink focus:outline-none focus:border-secondary"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary-700"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          </div>
        </form>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <StatCard
          title="Matching Verified"
          value={data.total_verified_scholarships}
          subtitle="Verified scholarships"
          icon={ShieldCheck}
          tone="primary"
          to="/student/discover"
        />
        <StatCard
          title="Eligible"
          value={data.eligible_scholarships}
          subtitle="Ready for you"
          icon={CheckCircle2}
          tone="success"
          to="/student/eligibility"
        />
        <StatCard
          title="Upcoming Deadlines"
          value={data.upcoming_deadlines_count}
          subtitle="Closing in 30 days"
          icon={Calendar}
          tone="warning"
          to="/student/notifications"
        />
        <StatCard
          title="Saved Scholarships"
          value={data.saved_scholarships_count}
          subtitle="Bookmarked"
          icon={Bookmark}
          tone="secondary"
          to="/student/saved"
        />
        <StatCard
          title="Tracked Applications"
          value={data.applications_count}
          subtitle="In your tracker"
          icon={ClipboardList}
          tone="primary"
          to="/student/applications"
        />
        <StatCard
          title="Documents Uploaded"
          value={data.documents_count}
          subtitle="Ready for checklists"
          icon={FileUp}
          tone="secondary"
          to="/student/documents"
        />
      </div>

      {/* Visual Analytics: Pie Chart, Bar Chart, and Deadline Graph */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PieDonutChart
          title="Applied Scholarships Breakdown"
          subtitle="Status distribution of scholarships in your tracker"
          data={appliedPieData}
          centerLabel="Applications"
          emptyMessage="You have not started tracking any applications yet. Open any scholarship's Details modal or visit Application Tracker to start."
        />

        <BarChartCard
          title="Eligibility Match Breakdown"
          subtitle={overview.note}
          data={eligibilityBarData}
          emptyMessage="No verified scholarships available yet."
        />

        <LineAreaGraph
          title="Upcoming Deadlines (Days Left)"
          subtitle="Days remaining until application closing dates"
          data={deadlineGraphData}
          strokeColor="#2563EB"
          unitLabel="d"
          emptyMessage="No upcoming scholarship deadlines right now."
        />
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6">
        <h2 className="text-base font-bold text-primary mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { to: '/student/assistant', label: 'Ask AI Assistant', icon: Bot },
            { to: '/student/profile', label: 'Update Profile', icon: UserCheck },
            { to: '/student/discover', label: 'Find Scholarships', icon: Search },
            { to: '/student/eligibility', label: 'Check Eligibility', icon: CheckCircle2 },
            { to: '/student/documents', label: 'Upload Documents', icon: FileUp },
          ].map((act) => {
            const Icon = act.icon
            return (
              <Link
                key={act.to}
                to={act.to}
                className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-surface hover:bg-primary-50 hover:border-secondary/40 text-xs font-semibold text-primary transition-colors"
              >
                <Icon className="w-4 h-4 text-secondary shrink-0" />
                <span>{act.label}</span>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Upcoming Deadlines + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-primary">Upcoming Deadlines</h2>
            <Link to="/student/notifications" className="text-xs font-semibold text-secondary hover:underline">
              Alerts ({data.unread_notifications_count})
            </Link>
          </div>
          {data.upcoming_deadlines.length === 0 ? (
            <p className="text-sm text-ink-muted">No upcoming scholarship deadlines right now.</p>
          ) : (
            <ul className="space-y-3">
              {data.upcoming_deadlines.map((d) => (
                <li
                  key={d.id}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl bg-surface border border-slate-200 text-xs"
                >
                  <div>
                    <Link
                      to={`/scholarships/${d.id}`}
                      className="font-bold text-primary hover:text-secondary line-clamp-1"
                    >
                      {d.scholarship_name}
                    </Link>
                    <p className="text-ink-subtle mt-0.5">{d.provider_name}</p>
                  </div>
                  <span className="font-semibold text-amber-700 bg-warning-50 px-2 py-1 rounded-lg shrink-0">
                    {formatDate(d.application_deadline)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-secondary" />
            <h2 className="text-base font-bold text-primary">Recent Activity</h2>
          </div>
          {data.recent_activities.length === 0 ? (
            <p className="text-xs text-ink-muted">No recent activity yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.recent_activities.slice(0, 5).map((act) => (
                <li key={act.id} className="text-xs border-l-2 border-secondary pl-3 py-0.5">
                  <p className="font-bold text-primary">{act.action}</p>
                  <p className="text-ink-muted line-clamp-1">{act.details}</p>
                  <p className="text-[11px] text-ink-subtle">{formatDateTime(act.timestamp)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recommended Scholarships */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-primary">Recommended Scholarships for You</h2>
            <p className="text-xs text-ink-muted">
              Sorted by how well each scholarship matches your profile, deadlines, and documents.
            </p>
          </div>
          <Link
            to="/student/recommendations"
            className="inline-flex items-center gap-1 text-sm font-semibold text-secondary hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {data.recommended_scholarships.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No Scholarships Available Yet"
            description="Verified scholarships will appear here once approved."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.recommended_scholarships.map((item) => (
              <ScholarshipCard
                key={item.id}
                scholarship={item}
                studentMode
                isSaved={savedIds.has(item.id)}
                onViewDetails={setDetailItem}
                onCheckEligibility={handleCheckEligibility}
                onToggleSave={handleToggleSave}
                onAskAI={(s) =>
                  navigate(
                    `/student/assistant?scholarshipId=${s.id}&q=${encodeURIComponent(
                      `Am I eligible for ${s.scholarship_name}?`
                    )}`
                  )
                }
                onCheckDocuments={handleCheckDocuments}
                onTrackApplication={handleTrackApplication}
              />
            ))}
          </div>
        )}
      </div>

      <ScholarshipDetailModal
        scholarship={detailItem}
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        onStartTracking={handleTrackApplication}
      />
      <EligibilityModal
        result={eligResult}
        isOpen={Boolean(eligResult)}
        onClose={() => setEligResult(null)}
      />
      <DocumentChecklistModal
        checklist={checklistResult}
        isOpen={Boolean(checklistResult)}
        onClose={() => setChecklistResult(null)}
      />
    </div>
  )
}
