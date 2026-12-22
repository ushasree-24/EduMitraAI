import { useEffect, useState } from 'react'
import { Plus, Trash2, Check, X, MessageSquareMore, Edit3 } from 'lucide-react'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import StatusBadge from '../../components/common/StatusBadge'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import FormInput from '../../components/forms/FormInput'
import {
  COURSE_GROUPS,
  EDUCATION_LEVEL_OPTIONS,
  getCoursesForEducationLevel,
} from '../../constants/profileOptions'
import { formatCurrencyINR, formatDate } from '../../utils/formatters'

const EMPTY_FORM = {
  scholarship_name: '',
  provider_id: '',
  description: '',
  scholarship_amount: '',
  education_level: 'Undergraduate',
  course: '',
  scholarship_category: '',
  eligibility_summary: '',
  application_deadline: '',
  official_source_url: '',
  application_status: 'OPEN',
  is_demo: false,
}

export default function AdminScholarshipsPage({ pageTitle = 'Scholarship Management', filterMode = 'ALL' }) {
  const [scholarships, setScholarships] = useState([])
  const [providers, setProviders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [verifyModal, setVerifyModal] = useState(null) // { item, mode: 'approve'|'reject'|'request-info' }
  const [verifyForm, setVerifyForm] = useState({
    verification_type: 'Official Source Verification',
    evidence_description: '',
    evidence_url: '',
    notes: '',
  })

  const loadAll = async () => {
    setLoading(true)
    setError('')
    try {
      const [schList, provList] = await Promise.all([
        adminService.listScholarships(),
        adminService.listProviders(),
      ])
      setScholarships(schList)
      setProviders(provList)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load scholarships.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const filteredScholarships = scholarships.filter((s) => {
    if (filterMode === 'PENDING') {
      return s.verification_status === 'PENDING' || s.verification_status === 'INFO_REQUESTED'
    }
    return true
  })

  const openCreate = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, provider_id: providers[0]?.id ? String(providers[0].id) : '' })
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (item) => {
    setEditingId(item.id)
    setForm({
      scholarship_name: item.scholarship_name,
      provider_id: String(item.provider_id),
      description: item.description,
      scholarship_amount: item.scholarship_amount ?? '',
      education_level: item.education_level,
      course: item.course || '',
      scholarship_category: item.scholarship_category || '',
      eligibility_summary: item.eligibility_summary,
      application_deadline: item.application_deadline || '',
      official_source_url: item.official_source_url || '',
      application_status: item.application_status,
      is_demo: item.is_demo,
    })
    setFormError('')
    setFormOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const payload = {
        ...form,
        provider_id: Number(form.provider_id),
        scholarship_amount: form.scholarship_amount === '' ? null : Number(form.scholarship_amount),
        course: form.course || null,
        scholarship_category: form.scholarship_category || null,
        application_deadline: form.application_deadline || null,
        official_source_url: form.official_source_url || null,
      }
      if (editingId) {
        await adminService.updateScholarship(editingId, payload)
        setFeedback('Scholarship updated successfully.')
      } else {
        await adminService.createScholarship(payload)
        setFeedback('Scholarship created in PENDING status awaiting verification.')
      }
      setFormOpen(false)
      await loadAll()
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Failed to save scholarship.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.scholarship_name}"?`)) return
    try {
      await adminService.deleteScholarship(item.id)
      setFeedback(`Deleted "${item.scholarship_name}".`)
      await loadAll()
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete scholarship.'))
    }
  }

  const handleVerifySubmit = async (e) => {
    e.preventDefault()
    if (!verifyModal) return
    setFormError('')
    setSaving(true)
    try {
      const { item, mode } = verifyModal
      if (mode === 'approve') {
        await adminService.approveScholarship(item.id, verifyForm)
        setFeedback(`Approved "${item.scholarship_name}". Now visible to students.`)
      } else if (mode === 'reject') {
        await adminService.rejectScholarship(item.id, verifyForm)
        setFeedback(`Rejected "${item.scholarship_name}".`)
      } else {
        await adminService.requestMoreInfo(item.id, verifyForm)
        setFeedback(`Requested additional evidence for "${item.scholarship_name}".`)
      }
      setVerifyModal(null)
      await loadAll()
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Verification action failed.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading scholarship records..." />

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">{pageTitle}</h1>
          <p className="text-xs text-ink-muted mt-1">
            Add scholarships, inspect provider verification state, and approve or reject with evidence.
          </p>
        </div>
        <Button variant="primary" onClick={openCreate} disabled={providers.length === 0}>
          <Plus className="w-4 h-4" />
          <span>Add Scholarship</span>
        </Button>
      </div>

      {providers.length === 0 && (
        <Alert
          type="warning"
          message="Create and verify at least one Provider before adding scholarships."
        />
      )}
      {error && <Alert type="error" message={error} />}
      {feedback && <Alert type="success" message={feedback} onClose={() => setFeedback('')} />}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Scholarship</th>
                <th className="px-5 py-3.5">Provider &amp; Source</th>
                <th className="px-5 py-3.5">Application URL &amp; Docs</th>
                <th className="px-5 py-3.5">Award &amp; Level</th>
                <th className="px-5 py-3.5">Deadline</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredScholarships.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-ink-muted">
                    No scholarships match this view.
                  </td>
                </tr>
              ) : (
                filteredScholarships.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-bold text-primary">
                        {item.scholarship_name}
                      </p>
                      <p className="text-xs text-ink-subtle line-clamp-1">{item.eligibility_summary}</p>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <p className="font-semibold text-primary">{item.provider?.provider_name}</p>
                      <span className="text-ink-subtle">
                        Source: {item.sources?.[0]?.source_type || 'Portal'} • Provider: {item.provider?.verification_status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs max-w-[220px]">
                      {item.official_source_url || item.source_url ? (
                        <a
                          href={item.official_source_url || item.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-secondary hover:underline block truncate font-medium"
                        >
                          {item.official_source_url || item.source_url}
                        </a>
                      ) : (
                        <span className="text-ink-subtle block">No URL</span>
                      )}
                      <span className="text-[11px] text-ink-subtle line-clamp-1">
                        Docs: {(item.required_documents || []).join(', ') || 'Standard docs'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <p className="font-semibold text-primary">{formatCurrencyINR(item.scholarship_amount)}</p>
                      <span className="text-ink-subtle">{item.education_level}</span>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      {formatDate(item.application_deadline)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={item.verification_status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => {
                            setFormError('')
                            setVerifyForm({
                              verification_type: 'Official Source Verification',
                              evidence_description: '',
                              evidence_url: item.official_source_url || '',
                              notes: '',
                            })
                            setVerifyModal({ item, mode: 'approve' })
                          }}
                          title="Approve"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="warning"
                          onClick={() => {
                            setFormError('')
                            setVerifyForm({
                              verification_type: 'Evidence Follow-up',
                              evidence_description: '',
                              evidence_url: '',
                              notes: '',
                            })
                            setVerifyModal({ item, mode: 'request-info' })
                          }}
                          title="Request Info"
                        >
                          <MessageSquareMore className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => {
                            setFormError('')
                            setVerifyForm({
                              verification_type: 'Authenticity Review',
                              evidence_description: '',
                              evidence_url: '',
                              notes: '',
                            })
                            setVerifyModal({ item, mode: 'reject' })
                          }}
                          title="Reject"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openEdit(item)} title="Edit">
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleDelete(item)} title="Delete">
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Scholarship' : 'Add Scholarship Record'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert type="error" message={formError} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Scholarship Name"
              name="scholarship_name"
              required
              value={form.scholarship_name}
              onChange={(e) => setForm({ ...form, scholarship_name: e.target.value })}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-primary">Provider *</label>
              <select
                required
                value={form.provider_id}
                onChange={(e) => setForm({ ...form, provider_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="">Select Provider</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.provider_name} ({p.verification_status})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="admin-education-level" className="block text-sm font-semibold text-primary">
                Education Level *
              </label>
              <select
                id="admin-education-level"
                name="education_level"
                required
                value={form.education_level}
                onChange={(e) => {
                  const nextLevel = e.target.value
                  const validCourses = getCoursesForEducationLevel(nextLevel)
                  setForm({
                    ...form,
                    education_level: nextLevel,
                    course: nextLevel && !validCourses.includes(form.course) ? '' : form.course,
                  })
                }}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="">Select Education Level</option>
                {(form.education_level && !EDUCATION_LEVEL_OPTIONS.includes(form.education_level)
                  ? [form.education_level, ...EDUCATION_LEVEL_OPTIONS]
                  : EDUCATION_LEVEL_OPTIONS
                ).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="admin-course" className="block text-sm font-semibold text-primary">
                Course (Optional)
              </label>
              <select
                id="admin-course"
                name="course"
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="">All Eligible Courses</option>
                {form.course &&
                  !getCoursesForEducationLevel(form.education_level).includes(form.course) && (
                    <option value={form.course}>{form.course}</option>
                  )}
                {form.education_level ? (
                  getCoursesForEducationLevel(form.education_level).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))
                ) : (
                  COURSE_GROUPS.map((grp) => (
                    <optgroup key={grp.category} label={grp.category}>
                      {grp.courses.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  ))
                )}
              </select>
            </div>
            <FormInput
              label="Award Amount (INR)"
              name="scholarship_amount"
              type="number"
              value={form.scholarship_amount}
              onChange={(e) => setForm({ ...form, scholarship_amount: e.target.value })}
            />
            <FormInput
              label="Category"
              name="scholarship_category"
              placeholder="Merit / Need-Based"
              value={form.scholarship_category}
              onChange={(e) => setForm({ ...form, scholarship_category: e.target.value })}
            />
            <FormInput
              label="Application Deadline"
              name="application_deadline"
              type="date"
              value={form.application_deadline}
              onChange={(e) => setForm({ ...form, application_deadline: e.target.value })}
            />
            <FormInput
              label="Official Source URL"
              name="official_source_url"
              value={form.official_source_url}
              onChange={(e) => setForm({ ...form, official_source_url: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-primary">Eligibility Summary *</label>
            <textarea
              rows={2}
              required
              minLength={5}
              value={form.eligibility_summary}
              onChange={(e) => setForm({ ...form, eligibility_summary: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-primary">Description *</label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Scholarship' : 'Create (Pending Approval)'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Verification Evidence Modal */}
      <Modal
        isOpen={Boolean(verifyModal)}
        onClose={() => setVerifyModal(null)}
        title={
          verifyModal?.mode === 'approve'
            ? 'Approve Scholarship'
            : verifyModal?.mode === 'reject'
            ? 'Reject Scholarship'
            : 'Request More Information'
        }
      >
        <form onSubmit={handleVerifySubmit} className="space-y-4">
          {formError && <Alert type="error" message={formError} />}
          <FormInput
            label="Verification Type"
            name="verification_type"
            required
            value={verifyForm.verification_type}
            onChange={(e) => setVerifyForm({ ...verifyForm, verification_type: e.target.value })}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-primary">Evidence Description *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={verifyForm.evidence_description}
              onChange={(e) => setVerifyForm({ ...verifyForm, evidence_description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <FormInput
            label="Evidence URL"
            name="evidence_url"
            value={verifyForm.evidence_url}
            onChange={(e) => setVerifyForm({ ...verifyForm, evidence_url: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVerifyModal(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={
                verifyModal?.mode === 'approve'
                  ? 'success'
                  : verifyModal?.mode === 'reject'
                  ? 'danger'
                  : 'warning'
              }
              disabled={saving}
            >
              {saving ? 'Processing...' : 'Confirm'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
