import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardList, Download, ExternalLink, Plus, Save, Send } from 'lucide-react'
import { module2Service } from '../../services/module2Service'
import { scholarshipService } from '../../services/scholarshipService'
import { extractErrorMessage } from '../../services/api'
import { AuthContext } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import StudentAvatar from '../../components/common/StudentAvatar'
import Button from '../../components/common/Button'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import EmptyState from '../../components/common/EmptyState'
import { formatDate } from '../../utils/formatters'

const APPLICATION_STATUSES = [
  'Not started',
  'Preparing documents',
  'Ready to apply',
  'Applied',
  'Under review',
  'Approved',
  'Rejected',
]

export default function StudentApplicationsPage() {
  const auth = useContext(AuthContext)
  const user = auth?.user
  const profilePhotoUrl = auth?.profilePhotoUrl || ''
  const { showToast } = useToast()
  const [applications, setApplications] = useState([])
  const [scholarships, setScholarships] = useState([])
  const [newScholarshipId, setNewScholarshipId] = useState('')
  const [adminMessageDrafts, setAdminMessageDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = async () => {
    setLoading(true)
    try {
      const [apps, schRes] = await Promise.all([
        module2Service.getApplications(),
        scholarshipService.listVerified().catch(() => ({ items: [] })),
      ])
      setApplications(apps || [])
      setAdminMessageDrafts((prev) => {
        const next = { ...prev }
        ;(apps || []).forEach((a) => {
          next[a.id] = a.admin_message || `I got scholarship regarding ${a.scholarship_name}.`
        })
        return next
      })
      const items = schRes.items || []
      setScholarships(items)
      if (items.length > 0 && !newScholarshipId) {
        setNewScholarshipId(String(items[0].id))
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load application tracker.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleAddTracker = async (e) => {
    e.preventDefault()
    if (!newScholarshipId) return
    setError('')
    setSuccess('')
    try {
      const created = await module2Service.createApplication({
        scholarship_id: Number(newScholarshipId),
        status: 'Not started',
      })
      setApplications((prev) => {
        const filtered = prev.filter((a) => a.id !== created.id)
        return [created, ...filtered]
      })
      const msg = `Tracking started for "${created.scholarship_name}".`
      setSuccess(msg)
      showToast({ type: 'success', celebrate: true, title: 'Scholarship Applied & Tracked!', message: msg })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to start application tracking.')
      setError(msg)
      showToast({ type: 'error', title: 'Tracking Failed', message: msg })
    }
  }

  const handleUpdate = async (appRow, updates) => {
    setError('')
    setSuccess('')
    try {
      const payload = { ...updates }
      if (updates.status === 'Approved' && !updates.admin_message) {
        payload.admin_message =
          adminMessageDrafts[appRow.id] || `I got scholarship regarding ${appRow.scholarship_name}.`
      }
      const updated = await module2Service.updateApplication(appRow.id, payload)
      setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)))
      setAdminMessageDrafts((prev) => ({
        ...prev,
        [updated.id]: updated.admin_message || `I got scholarship regarding ${updated.scholarship_name}.`,
      }))
      const successMsg =
        payload.admin_message && updated.status === 'Approved'
          ? `Updated "${updated.scholarship_name}" to "${updated.status}" and sent your message to Admin.`
          : updates.notes !== undefined && !updates.status
          ? `Saved notes for "${updated.scholarship_name}".`
          : `Updated "${updated.scholarship_name}" to "${updated.status}".`
      setSuccess(successMsg)
      showToast({
        type: 'success',
        celebrate: updated.status === 'Applied' || updated.status === 'Approved',
        title:
          updated.status === 'Approved'
            ? 'Scholarship Approved & Admin Notified!'
            : updated.status === 'Applied'
            ? 'Scholarship Applied!'
            : 'Application Updated',
        message: successMsg,
      })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to update application status.')
      setError(msg)
      showToast({ type: 'error', title: 'Update Failed', message: msg })
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Application Tracker</h1>
          <p className="text-xs text-ink-muted mt-1">
            Follow step-by-step official portal guidance and manually track your submission milestones.
          </p>
        </div>

        <form onSubmit={handleAddTracker} className="flex gap-2">
          <select
            value={newScholarshipId}
            onChange={(e) => setNewScholarshipId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary max-w-xs"
          >
            {scholarships.map((s) => (
              <option key={s.id} value={s.id}>
                {s.scholarship_name}
              </option>
            ))}
          </select>
          <Button type="submit" variant="primary" size="sm">
            <Plus className="w-4 h-4" />
            <span>Track</span>
          </Button>
        </form>
      </div>

      <Alert
        type="info"
        message="Privacy safeguard: You submit applications directly on official scholarship portals. This platform never auto-submits forms or shares your documents externally."
      />

      {/* Applicant Photo & Portal Application Readiness Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <StudentAvatar
            name={user?.full_name || 'Student'}
            photoUrl={profilePhotoUrl}
            size="md"
          />
          <div>
            <p className="text-sm font-bold text-primary">
              Applicant Passport Photo ({user?.full_name || 'Student'})
            </p>
            <p className="text-xs text-ink-muted">
              {profilePhotoUrl
                ? 'Your passport photo is ready to attach while completing scholarship portal applications.'
                : 'No passport photo uploaded yet. Add one in My Profile to keep your application pack complete.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profilePhotoUrl ? (
            <>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                Photo Ready for Portal
              </span>
              <a
                href={profilePhotoUrl}
                download="applicant_passport_photo.jpg"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary-600 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Photo for Application</span>
              </a>
            </>
          ) : (
            <Link
              to="/student/profile"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-700 transition-colors"
            >
              <span>Upload Photo in Profile &rarr;</span>
            </Link>
          )}
        </div>
      </div>

      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}

      {loading ? (
        <LoadingSpinner label="Loading tracked applications..." />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No Applications Tracked Yet"
          description="Select a verified scholarship above or click 'Track Application' in any scholarship's Details modal to begin tracking."
        />
      ) : (
        <div className="space-y-5">
          {applications.map((appRow) => (
            <div
              key={appRow.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-primary">{appRow.scholarship_name}</h2>
                  <p className="text-xs text-ink-muted">
                    {appRow.provider_name} • Deadline: {formatDate(appRow.application_deadline)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={appRow.status}
                    onChange={(e) => handleUpdate(appRow, { status: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-primary bg-surface focus:outline-none focus:border-secondary"
                  >
                    {APPLICATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  {appRow.official_portal_url && (
                    <a
                      href={appRow.official_portal_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-700"
                    >
                      <span>Official Portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {appRow.guidance_steps?.length > 0 && (
                <div className="bg-surface rounded-xl p-4 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-primary">Step-by-Step Application Guidance</p>
                  <ol className="space-y-1.5 text-xs text-ink-muted list-decimal list-inside">
                    {appRow.guidance_steps.map((st) => (
                      <li key={st.step}>
                        <strong className="text-primary">{st.title}:</strong> {st.detail}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {appRow.status === 'Approved' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Scholarship Approved — Message to Admin</span>
                    </div>
                    {appRow.admin_notified_at && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Sent to Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-emerald-800">
                    Share your approval confirmation with the Admin (e.g., &ldquo;I got scholarship regarding {appRow.scholarship_name}.&rdquo;).
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      aria-label={`Approval message for ${appRow.scholarship_name}`}
                      value={
                        adminMessageDrafts[appRow.id] ??
                        appRow.admin_message ??
                        `I got scholarship regarding ${appRow.scholarship_name}.`
                      }
                      onChange={(e) =>
                        setAdminMessageDrafts((prev) => ({ ...prev, [appRow.id]: e.target.value }))
                      }
                      placeholder={`I got scholarship regarding ${appRow.scholarship_name}.`}
                      className="flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs text-primary focus:outline-none focus:border-emerald-600"
                    />
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() =>
                        handleUpdate(appRow, {
                          status: 'Approved',
                          admin_message:
                            adminMessageDrafts[appRow.id] ||
                            `I got scholarship regarding ${appRow.scholarship_name}.`,
                        })
                      }
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{appRow.admin_notified_at ? 'Update Admin Message' : 'Send Message to Admin'}</span>
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  defaultValue={appRow.notes || ''}
                  placeholder="Add personal notes, application reference ID, or submission date..."
                  id={`notes-${appRow.id}`}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:border-secondary"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const el = document.getElementById(`notes-${appRow.id}`)
                    handleUpdate(appRow, { notes: el ? el.value : '' })
                  }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Note</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
