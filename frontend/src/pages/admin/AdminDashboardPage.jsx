import { useEffect, useState } from 'react'
import {
  Users,
  Award,
  Building2,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Check,
  X,
  MessageSquareMore,
  Activity,
  RefreshCw,
  Radio,
} from 'lucide-react'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import StatCard from '../../components/cards/StatCard'
import StatusBadge from '../../components/common/StatusBadge'
import {
  BarChartCard,
  LineAreaGraph,
  PieDonutChart,
} from '../../components/charts/DashboardCharts'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import FormInput from '../../components/forms/FormInput'
import { formatDate, formatDateTime } from '../../utils/formatters'

export default function AdminDashboardPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [liveEnabled, setLiveEnabled] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [actionModal, setActionModal] = useState(null)
  const [evidenceForm, setEvidenceForm] = useState({
    verification_type: 'Official Portal & Notice Verification',
    evidence_description: '',
    evidence_url: '',
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [modalError, setModalError] = useState('')

  const loadDashboard = async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const res = await adminService.getDashboard()
      setData(res)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load admin dashboard.'))
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard(false)
  }, [])

  useEffect(() => {
    if (!liveEnabled) return
    const timer = setInterval(() => {
      loadDashboard(true)
    }, 15000)
    return () => clearInterval(timer)
  }, [liveEnabled])

  const openActionModal = (scholarship, actionType) => {
    setModalError('')
    setEvidenceForm({
      verification_type: 'Official Portal & Notice Verification',
      evidence_description: '',
      evidence_url: scholarship.official_source_url || '',
      notes: '',
    })
    setActionModal({ scholarship, actionType })
  }

  const handleVerificationSubmit = async (e) => {
    e.preventDefault()
    if (!actionModal) return
    setModalError('')
    setSubmitting(true)
    try {
      const { scholarship, actionType } = actionModal
      if (actionType === 'approve') {
        await adminService.approveScholarship(scholarship.id, evidenceForm)
        setFeedback(`Approved "${scholarship.scholarship_name}".`)
      } else if (actionType === 'reject') {
        await adminService.rejectScholarship(scholarship.id, evidenceForm)
        setFeedback(`Rejected "${scholarship.scholarship_name}".`)
      } else if (actionType === 'request-info') {
        await adminService.requestMoreInfo(scholarship.id, evidenceForm)
        setFeedback(`Requested additional details for "${scholarship.scholarship_name}".`)
      }
      setActionModal(null)
      await loadDashboard(true)
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Verification action failed.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading admin dashboard..." />
  if (error) return <Alert type="error" message={error} />
  if (!data) return null

  const ov = data.verification_overview || {}
  const verificationPieData = [
    { label: 'Verified Scholarships', value: ov.verified_scholarships || 0, color: '#16A34A' },
    { label: 'Pending Scholarships', value: ov.pending_scholarships || 0, color: '#F59E0B' },
    { label: 'Rejected Scholarships', value: ov.rejected_scholarships || 0, color: '#EF4444' },
    { label: 'Verified Providers', value: ov.verified_providers || 0, color: '#2563EB' },
    { label: 'Pending Providers', value: ov.pending_providers || 0, color: '#0EA5E9' },
  ]

  const appsBarData = Object.entries(data.applications_by_status || {}).map(([label, value], idx) => ({
    label,
    value,
    color: ['#2563EB', '#F59E0B', '#16A34A', '#8B5CF6', '#0EA5E9', '#EF4444'][idx % 6],
  }))

  const sourcePieData = Object.entries(data.scholarships_by_source || {}).map(([label, value], idx) => ({
    label,
    value,
    color: ['#123B70', '#2563EB', '#16A34A', '#F59E0B'][idx % 4],
  }))

  const timelineData = (data.activity_timeline || []).map((t) => ({
    label: t.date,
    value: t.events,
  }))

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Live Tracking Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
              liveEnabled ? 'bg-success-50 text-success' : 'bg-slate-100 text-ink-muted'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${liveEnabled ? 'animate-pulse' : ''}`} />
            <span>{liveEnabled ? 'Live Tracking ON (15s)' : 'Live Tracking Paused'}</span>
          </span>
          {data.last_updated_at && (
            <span className="text-xs text-ink-subtle">
              Updated: {formatDateTime(data.last_updated_at)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setLiveEnabled((prev) => !prev)}
          >
            {liveEnabled ? 'Pause Auto-Refresh' : 'Enable Auto-Refresh'}
          </Button>
          <Button size="sm" variant="primary" onClick={() => loadDashboard(true)}>
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Now</span>
          </Button>
        </div>
      </div>

      {feedback && (
        <Alert type="success" message={feedback} onClose={() => setFeedback('')} />
      )}

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <StatCard
          title="Registered Students"
          value={data.total_registered_students}
          icon={Users}
          tone="primary"
          to="/admin/users"
        />
        <StatCard
          title="Total Scholarships"
          value={data.total_scholarship_records}
          icon={Award}
          tone="secondary"
          to="/admin/scholarship-verification"
        />
        <StatCard
          title="Verified Providers"
          value={data.verified_providers}
          subtitle={`${data.pending_providers} awaiting review`}
          icon={Building2}
          tone="success"
          to="/admin/provider-verification"
        />
        <StatCard
          title="Approved Scholarships"
          value={data.verified_scholarships}
          subtitle="Visible to students"
          icon={ShieldCheck}
          tone="success"
          to="/admin/scholarship-verification"
        />
        <StatCard
          title="Pending Approvals"
          value={data.pending_verifications}
          subtitle="Needs admin review"
          icon={Clock}
          tone="warning"
          to="/admin/pending-approvals"
        />
        <StatCard
          title="Rejected Listings"
          value={data.rejected_scholarships}
          icon={XCircle}
          tone="danger"
          to="/admin/scholarship-verification"
        />
      </div>

      {/* Live Tracking Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PieDonutChart
          title="Verification Pipeline Breakdown"
          subtitle="Live share of verified, pending, and rejected records"
          data={verificationPieData}
          centerLabel="Records"
        />

        <LineAreaGraph
          title="Live 7-Day Platform Activity"
          subtitle="Daily student, verification, and assistant activity"
          data={timelineData}
          strokeColor="#2563EB"
          emptyMessage="No activity logged in the last 7 days."
        />

        <BarChartCard
          title="Student Applications by Status"
          subtitle="Live distribution of student scholarship applications"
          data={appsBarData}
          emptyMessage="No student applications have been tracked yet."
        />

        <PieDonutChart
          title="Scholarship Sources (Where Gathered)"
          subtitle="Origin breakdown of all stored scholarships"
          data={sourcePieData}
          centerLabel="Sources"
        />
      </div>

      {/* Agent Runs + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-card p-6">
          <h2 className="text-base font-bold text-primary mb-1">Assistant Step Activity</h2>
          <p className="text-xs text-ink-subtle mb-4">
            Recent automated search, eligibility, and checklist runs.
          </p>
          {(data.agent_activity_summary || []).length === 0 ? (
            <p className="text-xs text-ink-muted py-6">No assistant runs recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {data.agent_activity_summary.map((ag) => (
                <div
                  key={ag.agent_name}
                  className="flex items-center justify-between p-3 rounded-xl bg-surface border border-slate-200 text-xs"
                >
                  <div>
                    <p className="font-bold text-primary">{ag.agent_name}</p>
                    <p className="text-ink-subtle">
                      {ag.completed} completed • {ag.failed} failed
                    </p>
                  </div>
                  <span className="font-bold text-secondary bg-secondary-50 px-2.5 py-1 rounded-lg">
                    {ag.avg_ms} ms avg
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-secondary" />
            <h2 className="text-base font-bold text-primary">Live Activity Feed</h2>
          </div>
          {data.recent_activities.length === 0 ? (
            <p className="text-sm text-ink-muted">No platform activities recorded yet.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {data.recent_activities.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-4 p-3 rounded-xl bg-surface border border-slate-200 text-xs"
                >
                  <div>
                    <p className="font-bold text-primary">
                      {log.action}{' '}
                      <span className="font-normal text-ink-subtle">
                        ({log.entity_type}#{log.entity_id ?? '—'})
                      </span>
                    </p>
                    <p className="text-ink-muted mt-0.5">{log.details}</p>
                    {log.user_email && (
                      <p className="text-[11px] text-secondary mt-0.5">User: {log.user_email}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-ink-subtle shrink-0">
                    {formatDateTime(log.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Student Scholarship Approval Messages */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary">Student Scholarship Approvals</h2>
              <p className="text-xs text-ink-subtle">
                Messages from students reporting they received a scholarship in Application Tracker.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
            {(data.student_approval_messages || []).length} reported
          </span>
        </div>

        {(data.student_approval_messages || []).length === 0 ? (
          <div className="p-6 text-center text-xs text-ink-muted">
            No student scholarship approval messages have been reported yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {(data.student_approval_messages || []).map((msg) => (
              <div
                key={msg.application_id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-50/30 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-primary">{msg.student_name}</span>
                    {msg.student_email && (
                      <span className="text-xs text-ink-subtle">({msg.student_email})</span>
                    )}
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      Approved: {msg.scholarship_name}
                    </span>
                  </div>
                  <p className="text-xs text-ink font-medium">&ldquo;{msg.admin_message}&rdquo;</p>
                </div>
                <span className="text-[11px] text-ink-subtle shrink-0">
                  {formatDateTime(msg.admin_notified_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Approvals Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-primary">Pending Approvals</h2>
            <p className="text-xs text-ink-subtle">
              Verify the source URL and provider before approving a scholarship.
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-warning-50 text-amber-800">
            {data.pending_approvals.length} pending
          </span>
        </div>

        {data.pending_approvals.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            No scholarships are waiting for approval.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3.5">Scholarship Name</th>
                  <th className="px-6 py-3.5">Provider &amp; Source</th>
                  <th className="px-6 py-3.5">Submitted</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.pending_approvals.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-semibold text-primary">
                      {row.scholarship_name}
                    </td>
                    <td className="px-6 py-4 text-ink-muted text-xs">
                      <div className="font-semibold text-primary">{row.provider_name}</div>
                      {row.official_source_url && (
                        <a
                          href={row.official_source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-secondary hover:underline block truncate max-w-[220px]"
                        >
                          {row.official_source_url}
                        </a>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-ink-muted">{formatDate(row.submission_date)}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={row.verification_status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openActionModal(row, 'view')}
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => openActionModal(row, 'approve')}
                          title="Approve"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="warning"
                          onClick={() => openActionModal(row, 'request-info')}
                          title="Request Info"
                        >
                          <MessageSquareMore className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => openActionModal(row, 'reject')}
                          title="Reject"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Verification Action / View Modal */}
      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.actionType === 'approve'
            ? 'Approve Scholarship'
            : actionModal?.actionType === 'reject'
            ? 'Reject Scholarship'
            : actionModal?.actionType === 'request-info'
            ? 'Request Additional Info'
            : 'Pending Scholarship Summary'
        }
      >
        {actionModal?.actionType === 'view' ? (
          <div className="space-y-3 text-sm text-ink-muted">
            <p><strong className="text-primary">Scholarship:</strong> {actionModal.scholarship.scholarship_name}</p>
            <p><strong className="text-primary">Provider:</strong> {actionModal.scholarship.provider_name}</p>
            <p><strong className="text-primary">Source URL:</strong> {actionModal.scholarship.official_source_url || 'Not provided'}</p>
            <p><strong className="text-primary">Status:</strong> {actionModal.scholarship.verification_status}</p>
            <p><strong className="text-primary">Submitted:</strong> {formatDateTime(actionModal.scholarship.submission_date)}</p>
            <div className="pt-3 flex justify-end">
              <Button onClick={() => setActionModal(null)}>Close</Button>
            </div>
          </div>
        ) : (
          actionModal && (
            <form onSubmit={handleVerificationSubmit} className="space-y-4">
              {modalError && <Alert type="error" message={modalError} />}
              <p className="text-xs text-ink-muted bg-surface p-3 rounded-xl border border-slate-200">
                Target: <strong className="text-primary">{actionModal.scholarship.scholarship_name}</strong>
              </p>
              <FormInput
                label="Verification Method"
                name="verification_type"
                required
                value={evidenceForm.verification_type}
                onChange={(e) => setEvidenceForm({ ...evidenceForm, verification_type: e.target.value })}
              />
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-primary">
                  Notes / Evidence Summary <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  placeholder="Describe the official portal check or reason..."
                  value={evidenceForm.evidence_description}
                  onChange={(e) =>
                    setEvidenceForm({ ...evidenceForm, evidence_description: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-secondary"
                />
              </div>
              <FormInput
                label="Source URL (Optional)"
                name="evidence_url"
                placeholder="https://official-portal.gov/notice.pdf"
                value={evidenceForm.evidence_url}
                onChange={(e) => setEvidenceForm({ ...evidenceForm, evidence_url: e.target.value })}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setActionModal(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={
                    actionModal.actionType === 'approve'
                      ? 'success'
                      : actionModal.actionType === 'reject'
                      ? 'danger'
                      : 'warning'
                  }
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Confirm'}
                </Button>
              </div>
            </form>
          )
        )}
      </Modal>
    </div>
  )
}
