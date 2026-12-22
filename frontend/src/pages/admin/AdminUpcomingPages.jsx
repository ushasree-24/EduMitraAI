import { useEffect, useState } from 'react'
import {
  SlidersHorizontal,
  FolderOpen,
  Bot,
  BarChart3,
  Edit3,
  RefreshCw,
  Download,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Trash2,
  ShieldCheck,
  Gauge,
  Eye,
  Lock,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import { BarChartCard, PieDonutChart } from '../../components/charts/DashboardCharts'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import DocumentPreviewModal, { readPreviewError } from '../../components/modals/DocumentPreviewModal'
import FormInput from '../../components/forms/FormInput'
import StatusBadge from '../../components/common/StatusBadge'
import ThemeModeSelector from '../../components/common/ThemeModeSelector'
import { formatCurrencyINR, formatDate, formatDateTime } from '../../utils/formatters'

export function AdminCriteriaPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const loadCriteria = async () => {
    setLoading(true)
    setError('')
    try {
      const list = await adminService.listCriteria()
      setItems(list || [])
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load eligibility criteria.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCriteria()
  }, [])

  const openEditor = (item) => {
    setEditing({
      scholarship_id: item.scholarship_id,
      scholarship_name: item.scholarship_name,
      education_levels: (item.education_levels || []).join(', '),
      courses: (item.courses || []).join(', '),
      min_cgpa: item.min_cgpa ?? '',
      max_family_income: item.max_family_income ?? '',
      allowed_states: (item.allowed_states || []).join(', '),
      allowed_categories: (item.allowed_categories || []).join(', '),
      mandatory_conditions: (item.mandatory_conditions || []).join('; '),
    })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    setError('')
    try {
      const toList = (str, sep = ',') =>
        str
          .split(sep)
          .map((x) => x.trim())
          .filter(Boolean)

      const updated = await adminService.updateCriteria(editing.scholarship_id, {
        education_levels: toList(editing.education_levels),
        courses: toList(editing.courses),
        min_cgpa: editing.min_cgpa === '' ? null : Number(editing.min_cgpa),
        max_family_income: editing.max_family_income === '' ? null : Number(editing.max_family_income),
        allowed_states: toList(editing.allowed_states),
        allowed_categories: toList(editing.allowed_categories),
        mandatory_conditions: toList(editing.mandatory_conditions, ';'),
      })
      setItems((prev) =>
        prev.map((row) => (row.scholarship_id === updated.scholarship_id ? updated : row))
      )
      setFeedback(`Updated eligibility criteria for "${updated.scholarship_name}".`)
      setEditing(null)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update criteria.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading scholarship eligibility criteria..." />

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary flex items-center gap-2">
            <SlidersHorizontal className="w-6 h-6 text-secondary" />
            <span>Eligibility Criteria</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            View and edit CGPA, income, state, course, and category rules for each scholarship.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadCriteria}>
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </Button>
      </div>

      {error && <Alert type="error" message={error} />}
      {feedback && <Alert type="success" message={feedback} onClose={() => setFeedback('')} />}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Scholarship</th>
                <th className="px-5 py-3.5">Education &amp; Courses</th>
                <th className="px-5 py-3.5">Min CGPA</th>
                <th className="px-5 py-3.5">Income Limit</th>
                <th className="px-5 py-3.5">States &amp; Categories</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.scholarship_id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <p className="font-bold text-primary">{item.scholarship_name}</p>
                    <p className="text-xs text-ink-subtle">{item.provider_name}</p>
                  </td>
                  <td className="px-5 py-4 text-xs text-ink-muted">
                    <p className="font-semibold text-primary">{(item.education_levels || []).join(', ') || 'Any'}</p>
                    <p>{(item.courses || []).join(', ') || 'All courses'}</p>
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold text-primary">
                    {item.min_cgpa !== null && item.min_cgpa !== undefined ? `${item.min_cgpa}` : 'None'}
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold text-primary">
                    {item.max_family_income ? formatCurrencyINR(item.max_family_income) : 'No cap'}
                  </td>
                  <td className="px-5 py-4 text-xs text-ink-muted">
                    <p>{(item.allowed_states || []).join(', ') || 'All India'}</p>
                    <p className="text-ink-subtle">{(item.allowed_categories || []).join(', ') || 'All categories'}</p>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={item.verification_status} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Button size="sm" variant="outline" onClick={() => openEditor(item)}>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Rules</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Criteria: ${editing?.scholarship_name || ''}`}
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4">
            <FormInput
              label="Education Levels (comma separated)"
              name="education_levels"
              value={editing.education_levels}
              onChange={(e) => setEditing({ ...editing, education_levels: e.target.value })}
            />
            <FormInput
              label="Eligible Courses (comma separated)"
              name="courses"
              value={editing.courses}
              onChange={(e) => setEditing({ ...editing, courses: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label="Minimum CGPA (0-10)"
                name="min_cgpa"
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={editing.min_cgpa}
                onChange={(e) => setEditing({ ...editing, min_cgpa: e.target.value })}
              />
              <FormInput
                label="Max Family Income (INR)"
                name="max_family_income"
                type="number"
                min="0"
                value={editing.max_family_income}
                onChange={(e) => setEditing({ ...editing, max_family_income: e.target.value })}
              />
            </div>
            <FormInput
              label="Allowed States (comma separated)"
              name="allowed_states"
              value={editing.allowed_states}
              onChange={(e) => setEditing({ ...editing, allowed_states: e.target.value })}
            />
            <FormInput
              label="Allowed Categories (comma separated)"
              name="allowed_categories"
              value={editing.allowed_categories}
              onChange={(e) => setEditing({ ...editing, allowed_categories: e.target.value })}
            />
            <FormInput
              label="Other Conditions (semicolon separated)"
              name="mandatory_conditions"
              value={editing.mandatory_conditions}
              onChange={(e) => setEditing({ ...editing, mandatory_conditions: e.target.value })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Criteria'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

export function AdminDocumentsPage() {
  const [data, setData] = useState(null)
  const [activeTab, setActiveTab] = useState('scholarship') // scholarship | student
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [editSch, setEditSch] = useState(null)
  const [saving, setSaving] = useState(false)
  const [previewDoc, setPreviewDoc] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewMime, setPreviewMime] = useState('')
  const [previewNeedsPassword, setPreviewNeedsPassword] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewDoc(null)
    setPreviewUrl('')
    setPreviewMime('')
    setPreviewNeedsPassword(false)
    setPreviewError('')
    setPreviewLoading(false)
  }

  const handlePreviewStudentDoc = async (doc, unlockPassword = '') => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewDoc(doc)
    setPreviewUrl('')
    setPreviewMime('')
    setPreviewNeedsPassword(false)
    setPreviewError('')
    setPreviewLoading(true)
    try {
      const blob = await adminService.fetchStudentDocumentPreviewBlob(doc.id, unlockPassword)
      setPreviewMime(blob.type || doc.mime_type || '')
      setPreviewUrl(URL.createObjectURL(blob))
    } catch (err) {
      const msg = await readPreviewError(err, 'Unable to load student document preview.')
      if (err?.response?.status === 423) {
        setPreviewNeedsPassword(true)
      }
      setPreviewError(msg)
    } finally {
      setPreviewLoading(false)
    }
  }

  const loadDocs = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminService.listDocumentsOverview()
      setData(res)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load documents overview.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDocs()
  }, [])

  const openScholarshipDocEdit = (sch) => {
    setEditSch({
      scholarship_id: sch.scholarship_id,
      scholarship_name: sch.scholarship_name,
      required_documents: (sch.required_documents || []).join(', '),
      official_source_url: sch.official_source_url || '',
      guideline_text: '',
    })
  }

  const handleSaveScholarshipDocs = async (e) => {
    e.preventDefault()
    if (!editSch) return
    setSaving(true)
    setError('')
    try {
      const docsList = editSch.required_documents
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
      const updated = await adminService.updateScholarshipDocuments(editSch.scholarship_id, {
        required_documents: docsList,
        official_source_url: editSch.official_source_url.trim(),
        guideline_text: editSch.guideline_text.trim(),
      })
      setData(updated)
      setFeedback(`Updated required documents & source for "${editSch.scholarship_name}".`)
      setEditSch(null)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update scholarship documents.'))
    } finally {
      setSaving(false)
    }
  }

  const handleStudentDocStatus = async (docId, status) => {
    setError('')
    try {
      await adminService.updateStudentDocumentStatus(docId, status)
      setFeedback(`Updated student document #${docId} to "${status}".`)
      await loadDocs()
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update document status.'))
    }
  }

  const handleDeleteStudentDoc = async (docId) => {
    if (!window.confirm('Delete this student-uploaded document permanently?')) return
    setError('')
    try {
      await adminService.deleteStudentDocument(docId)
      setFeedback(`Deleted student document #${docId}.`)
      await loadDocs()
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to delete document.'))
    }
  }

  if (loading) return <LoadingSpinner label="Loading scholarship & student document management..." />

  const schDocs = data?.scholarship_documents || []
  const sources = data?.scholarship_sources || []
  const studentDocs = data?.student_documents || []

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary flex items-center gap-2">
            <FolderOpen className="w-6 h-6 text-secondary" />
            <span>Document Management</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Manage required documents &amp; official sources for scholarships, and review documents uploaded by students.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadDocs}>
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </Button>
      </div>

      {error && <Alert type="error" message={error} />}
      {feedback && <Alert type="success" message={feedback} onClose={() => setFeedback('')} />}

      {/* Tab Menu */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('scholarship')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
            activeTab === 'scholarship'
              ? 'bg-primary text-white border-primary'
              : 'bg-white text-ink-muted border-slate-200 hover:bg-slate-50'
          }`}
        >
          Scholarship Documents &amp; Sources ({schDocs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('student')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
            activeTab === 'student'
              ? 'bg-primary text-white border-primary'
              : 'bg-white text-ink-muted border-slate-200 hover:bg-slate-50'
          }`}
        >
          User Uploaded Documents ({studentDocs.length})
        </button>
      </div>

      {activeTab === 'scholarship' ? (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-primary">Scholarship Required Documents &amp; Application URLs</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Scholarship</th>
                    <th className="px-5 py-3.5">Application / Source URL</th>
                    <th className="px-5 py-3.5">Required Documents</th>
                    <th className="px-5 py-3.5">Verified</th>
                    <th className="px-5 py-3.5 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {schDocs.map((sch) => (
                    <tr key={sch.scholarship_id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-bold text-primary">{sch.scholarship_name}</p>
                        <p className="text-ink-subtle">{sch.provider_name}</p>
                      </td>
                      <td className="px-5 py-4 max-w-[240px]">
                        {sch.official_source_url ? (
                          <a
                            href={sch.official_source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-secondary hover:underline truncate max-w-full"
                          >
                            <span className="truncate">{sch.official_source_url}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-ink-subtle">Not set</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          {(sch.required_documents || []).length > 0 ? (
                            sch.required_documents.map((d) => (
                              <span key={d} className="px-2 py-0.5 rounded bg-slate-100 text-ink-muted font-medium">
                                {d}
                              </span>
                            ))
                          ) : (
                            <span className="text-ink-subtle">None set</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={sch.verification_status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button size="sm" variant="outline" onClick={() => openScholarshipDocEdit(sch)}>
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit Docs &amp; Source</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-primary">Attached Source &amp; Guideline Records ({sources.length})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Scholarship</th>
                    <th className="px-5 py-3.5">Source Type</th>
                    <th className="px-5 py-3.5">Source URL</th>
                    <th className="px-5 py-3.5">Last Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {sources.map((src) => (
                    <tr key={src.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-primary">{src.scholarship_name}</td>
                      <td className="px-5 py-3.5 font-semibold text-ink-muted">{src.source_type}</td>
                      <td className="px-5 py-3.5 max-w-[260px]">
                        <a href={src.source_url} target="_blank" rel="noreferrer" className="text-secondary hover:underline truncate block">
                          {src.source_url}
                        </a>
                      </td>
                      <td className="px-5 py-3.5 text-ink-muted">
                        {src.last_verified_at ? formatDate(src.last_verified_at) : 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-primary">Documents Uploaded by Students ({studentDocs.length})</h2>
            <p className="text-xs text-ink-subtle">Review status or remove invalid uploads; private file bytes remain restricted.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-5 py-3.5">Document Type</th>
                  <th className="px-5 py-3.5">File Name &amp; Size</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Uploaded</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {studentDocs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-ink-muted">
                      No student documents uploaded yet.
                    </td>
                  </tr>
                ) : (
                  studentDocs.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-bold text-primary">{d.student_name}</p>
                        <p className="text-ink-subtle">{d.student_email}</p>
                      </td>
                      <td className="px-5 py-4 font-semibold text-primary">{d.document_type}</td>
                      <td className="px-5 py-4 text-ink-muted">
                        <p className="font-medium text-primary flex items-center gap-1.5">
                          <span>{d.original_filename}</span>
                          {d.is_password_protected && (
                            <span
                              title="Password required on preview"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold shrink-0"
                            >
                              <Lock className="w-2.5 h-2.5" /> Protected
                            </span>
                          )}
                        </p>
                        <p className="text-ink-subtle">{Math.max(1, Math.round((d.file_size || 0) / 1024))} KB</p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-full font-semibold ${
                            d.status === 'Extraction completed'
                              ? 'bg-success-50 text-success'
                              : d.status === 'Needs review'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-primary-50 text-primary'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-ink-muted">{formatDateTime(d.uploaded_at)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handlePreviewStudentDoc(d)}
                            title="Preview Document"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => handleStudentDocStatus(d.id, 'Extraction completed')}
                            title="Mark Verified"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="warning"
                            onClick={() => handleStudentDocStatus(d.id, 'Needs review')}
                            title="Flag Needs Review"
                          >
                            <span>Review</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleDeleteStudentDoc(d.id)}
                            title="Delete Document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      )}

      <Modal
        isOpen={Boolean(editSch)}
        onClose={() => setEditSch(null)}
        title={`Manage Documents: ${editSch?.scholarship_name || ''}`}
      >
        {editSch && (
          <form onSubmit={handleSaveScholarshipDocs} className="space-y-4">
            <FormInput
              label="Required Documents (comma separated)"
              name="required_documents"
              required
              placeholder="Academic marks memo, Income certificate, Domicile certificate"
              value={editSch.required_documents}
              onChange={(e) => setEditSch({ ...editSch, required_documents: e.target.value })}
            />
            <FormInput
              label="Official Application / Source URL"
              name="official_source_url"
              placeholder="https://scholarships.gov.in"
              value={editSch.official_source_url}
              onChange={(e) => setEditSch({ ...editSch, official_source_url: e.target.value })}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-primary">
                Additional Guideline Notes (Optional — indexed for AI Assistant)
              </label>
              <textarea
                rows={3}
                placeholder="Paste official circular or document instructions..."
                value={editSch.guideline_text}
                onChange={(e) => setEditSch({ ...editSch, guideline_text: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-secondary"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditSch(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Documents & Source'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <DocumentPreviewModal
        documentItem={previewDoc}
        previewUrl={previewUrl}
        previewMime={previewMime}
        needsPassword={previewNeedsPassword}
        onUnlockWithPassword={(pw) => previewDoc && handlePreviewStudentDoc(previewDoc, pw)}
        loading={previewLoading}
        error={previewError}
        onClose={closePreview}
      />
    </div>
  )
}

export function AdminAgentMonitoringPage() {
  const [data, setData] = useState(null)
  const [activeTab, setActiveTab] = useState('usage') // usage | logs
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadMonitoring = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminService.getAgentMonitoring(100)
      setData(res)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load agent monitoring logs.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMonitoring()
  }, [])

  if (loading) return <LoadingSpinner label="Loading agent usage, limits, and execution logs..." />
  if (error) return <Alert type="error" message={error} />

  const summary = data?.summary || []
  const logs = data?.logs || []
  const limits = data?.limits || {}

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary flex items-center gap-2">
            <Bot className="w-6 h-6 text-secondary" />
            <span>Agent Monitoring, Usage &amp; Limits</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Monitor all 10 specialized agents, usage counts against configured limits, and recent step logs.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={loadMonitoring}>
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Menu Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('usage')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
            activeTab === 'usage'
              ? 'bg-primary text-white border-primary'
              : 'bg-white text-ink-muted border-slate-200 hover:bg-slate-50'
          }`}
        >
          Agents Usage &amp; Limits ({summary.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
            activeTab === 'logs'
              ? 'bg-primary text-white border-primary'
              : 'bg-white text-ink-muted border-slate-200 hover:bg-slate-50'
          }`}
        >
          Execution Step Logs ({logs.length})
        </button>
      </div>

      {activeTab === 'usage' ? (
        <div className="space-y-6">
          {/* Global Agent Limits Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Max Steps / Query', value: limits.max_steps_per_request ?? 12 },
              { label: 'Max Retries / Step', value: limits.max_retries ?? 2 },
              { label: 'API Rate Limit', value: `${limits.rate_limit_rpm ?? 120}/min` },
              { label: 'Daily Soft Limit / Agent', value: limits.daily_soft_limit ?? 1200 },
            ].map((card) => (
              <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
                <p className="text-xs text-ink-subtle font-medium flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5 text-secondary" />
                  {card.label}
                </p>
                <p className="text-xl font-extrabold text-primary mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BarChartCard
              title="Runs by Agent"
              subtitle="Total executions recorded per agent"
              data={summary.slice(0, 6).map((s) => ({
                label: s.agent_name.replace('Agent', ''),
                value: s.runs,
              }))}
            />
            <BarChartCard
              title="Average Latency (ms)"
              subtitle="Execution speed per agent"
              data={summary.slice(0, 6).map((s) => ({
                label: s.agent_name.replace('Agent', ''),
                value: s.avg_ms,
                color: '#16A34A',
              }))}
            />
          </div>

          {/* All 10 Agents Usage & Limit Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-primary">Per-Agent Usage &amp; Limit Utilization</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Agent</th>
                    <th className="px-5 py-3.5">Total Runs</th>
                    <th className="px-5 py-3.5">Completed / Failed</th>
                    <th className="px-5 py-3.5">Avg Latency</th>
                    <th className="px-5 py-3.5">Usage vs Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {summary.map((ag) => (
                    <tr key={ag.agent_name} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-primary">{ag.agent_name}</td>
                      <td className="px-5 py-3.5 font-semibold text-primary">{ag.runs}</td>
                      <td className="px-5 py-3.5">
                        <span className="text-success font-semibold">{ag.completed} ok</span>
                        {' / '}
                        <span className="text-red-600 font-semibold">{ag.failed} failed</span>
                      </td>
                      <td className="px-5 py-3.5 text-secondary font-semibold">{ag.avg_ms} ms</td>
                      <td className="px-5 py-3.5 w-60">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-ink-muted">
                            {ag.runs} / {ag.usage_limit ?? 1200}
                          </span>
                          <span className="font-bold text-primary">{ag.utilization_pct ?? 0}%</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-secondary rounded-full"
                            style={{ width: `${Math.max(ag.runs > 0 ? 4 : 0, ag.utilization_pct ?? 0)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-primary">Recent Step Logs ({logs.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Agent</th>
                  <th className="px-5 py-3.5">Step</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Duration</th>
                  <th className="px-5 py-3.5">Summary</th>
                  <th className="px-5 py-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-ink-muted">
                      No assistant activity logged yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-primary">{l.agent_name}</td>
                      <td className="px-5 py-3.5 text-ink-muted">{l.step_label}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                            l.status === 'failed'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-success-50 text-success'
                          }`}
                        >
                          {l.status === 'failed' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          {l.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-secondary">{l.duration_ms} ms</td>
                      <td className="px-5 py-3.5 text-ink-muted max-w-xs truncate">{l.summary || l.error_message || '—'}</td>
                      <td className="px-5 py-3.5 text-ink-subtle">{formatDateTime(l.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminReportsPage() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReports = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminService.getReportsAnalytics()
      setReport(res)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load reports and analytics.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReports()
  }, [])

  const exportCsv = () => {
    if (!report) return
    const rows = [
      ['Metric', 'Value'],
      ['Total Students', report.totals.students],
      ['Total Scholarships', report.totals.scholarships],
      ['Active Scholarships', report.totals.active_scholarships],
      ['Expired Scholarships', report.totals.expired_scholarships],
      ['Total Applications', report.totals.applications],
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'scholarship-platform-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <LoadingSpinner label="Generating platform analytics..." />
  if (error) return <Alert type="error" message={error} />
  if (!report) return null

  const levelData = Object.entries(report.scholarships_by_education_level || {}).map(([label, value]) => ({
    label,
    value,
  }))
  const typeData = Object.entries(report.scholarships_by_type || {}).map(([label, value]) => ({
    label,
    value,
  }))
  const completionData = Object.entries(report.student_profile_completion || {}).map(([label, value]) => ({
    label,
    value,
  }))
  const appData = Object.entries(report.applications_by_status || {}).map(([label, value]) => ({
    label,
    value,
  }))

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-secondary" />
            <span>Reports &amp; Analytics</span>
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Live breakdown of scholarships, student profile readiness, and application tracking.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={loadReports}>
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </Button>
          <Button size="sm" variant="primary" onClick={exportCsv}>
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {[
          { label: 'Students', value: report.totals.students },
          { label: 'Scholarships', value: report.totals.scholarships },
          { label: 'Active', value: report.totals.active_scholarships },
          { label: 'Expired', value: report.totals.expired_scholarships },
          { label: 'Applications', value: report.totals.applications },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
            <p className="text-xs text-ink-subtle font-medium">{card.label}</p>
            <p className="text-2xl font-extrabold text-primary mt-1">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PieDonutChart
          title="Scholarships by Type"
          subtitle="Central, State, Institutional, and Private breakdown"
          data={typeData}
          centerLabel="Types"
        />
        <BarChartCard
          title="Scholarships by Education Level"
          subtitle="Distribution across degree levels"
          data={levelData}
        />
        <BarChartCard
          title="Student Profile Completion"
          subtitle="Number of students in each completion bracket"
          data={completionData}
        />
        <PieDonutChart
          title="Student Applications by Status"
          subtitle="Current student application progress"
          data={appData}
          centerLabel="Apps"
          emptyMessage="No student applications tracked yet."
        />
      </div>
    </div>
  )
}

export function AdminSettingsPage() {
  const { user } = useAuth()
  return (
    <div className="max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-card p-7 space-y-5 animate-fade-in">
      <h1 className="text-2xl font-extrabold text-primary">Admin Account Settings</h1>
      <div className="space-y-2 text-sm text-ink-muted border-t border-slate-100 pt-4">
        <p><strong className="text-primary">Administrator:</strong> {user?.full_name}</p>
        <p><strong className="text-primary">Email:</strong> {user?.email}</p>
        <p><strong className="text-primary">Role:</strong> {user?.role}</p>
      </div>
      <div className="border-t border-slate-100 pt-5">
        <ThemeModeSelector />
      </div>
    </div>
  )
}
