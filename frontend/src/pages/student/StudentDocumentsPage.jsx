import { useEffect, useState } from 'react'
import {
  FileUp,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ShieldAlert,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react'
import { module2Service } from '../../services/module2Service'
import { scholarshipService } from '../../services/scholarshipService'
import { extractErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import DocumentPreviewModal, { readPreviewError } from '../../components/modals/DocumentPreviewModal'
import Button from '../../components/common/Button'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import { formatDateTime } from '../../utils/formatters'

const DOCUMENT_TYPES = [
  '',
  'Academic marks memo',
  'Income certificate',
  'Category certificate',
  'Bonafide certificate',
  'Domicile certificate',
  'Other scholarship-specific document',
]

export default function StudentDocumentsPage() {
  const { showToast } = useToast()
  const [docs, setDocs] = useState([])
  const [scholarships, setScholarships] = useState([])
  const [selectedScholarshipId, setSelectedScholarshipId] = useState('')
  const [checklist, setChecklist] = useState(null)

  const [file, setFile] = useState(null)
  const [docType, setDocType] = useState('')
  const [pdfPassword, setPdfPassword] = useState('')
  const [confirmPdfPassword, setConfirmPdfPassword] = useState('')
  const [showPdfPassword, setShowPdfPassword] = useState(false)
  const [showConfirmPdfPassword, setShowConfirmPdfPassword] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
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

  const handlePreview = async (doc, unlockPassword = '') => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewDoc(doc)
    setPreviewUrl('')
    setPreviewMime('')
    setPreviewNeedsPassword(false)
    setPreviewError('')
    setPreviewLoading(true)
    try {
      const blob = await module2Service.fetchDocumentPreviewBlob(doc.id, unlockPassword)
      setPreviewMime(blob.type || doc.mime_type || '')
      setPreviewUrl(URL.createObjectURL(blob))
    } catch (err) {
      const msg = await readPreviewError(err, 'Unable to load document preview.')
      if (err?.response?.status === 423) {
        setPreviewNeedsPassword(true)
      }
      setPreviewError(msg)
    } finally {
      setPreviewLoading(false)
    }
  }

  const loadData = async () => {
    setLoading(true)
    try {
      const [docList, schList] = await Promise.all([
        module2Service.getDocuments(),
        scholarshipService.listVerified().catch(() => ({ items: [] })),
      ])
      setDocs(docList || [])
      const items = schList.items || []
      setScholarships(items)
      if (items.length > 0 && !selectedScholarshipId) {
        setSelectedScholarshipId(String(items[0].id))
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load your documents.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (!selectedScholarshipId) return
    module2Service
      .getDocumentChecklist(Number(selectedScholarshipId))
      .then(setChecklist)
      .catch(() => {})
  }, [selectedScholarshipId, docs])

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) {
      setError('Please select a PDF, JPG, or PNG file to upload.')
      return
    }
    if (pdfPassword && pdfPassword !== confirmPdfPassword) {
      const mismatchMsg = 'Document password and confirm password do not match.'
      setError(mismatchMsg)
      showToast({ type: 'error', title: 'Password Mismatch', message: mismatchMsg })
      return
    }
    setError('')
    setSuccess('')
    setUploading(true)
    try {
      const created = await module2Service.uploadDocument(file, docType, pdfPassword, confirmPdfPassword)
      setDocs((prev) => [created, ...prev])
      setFile(null)
      setDocType('')
      setPdfPassword('')
      setConfirmPdfPassword('')
      const inputEl = document.getElementById('docFile')
      if (inputEl) inputEl.value = ''
      const msg = `Uploaded "${created.original_filename}" (${created.status}).`
      setSuccess(msg)
      showToast({ type: 'success', title: 'Document Uploaded', message: msg })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Document upload failed.')
      setError(msg)
      showToast({ type: 'error', title: 'Upload Failed', message: msg })
    } finally {
      setUploading(false)
    }
  }

  const handleConfirm = async (doc, applyToProfile) => {
    setError('')
    setSuccess('')
    try {
      const updated = await module2Service.confirmDocument(
        doc.id,
        doc.extracted_fields || {},
        applyToProfile
      )
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
      const msg = applyToProfile
        ? 'Confirmed extracted fields and updated your student profile.'
        : 'Document extraction confirmed.'
      setSuccess(msg)
      showToast({ type: 'success', title: 'Extraction Confirmed', message: msg })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to confirm document extraction.')
      setError(msg)
      showToast({ type: 'error', title: 'Confirmation Failed', message: msg })
    }
  }

  const handleDelete = async (docId) => {
    setError('')
    setSuccess('')
    try {
      await module2Service.deleteDocument(docId)
      setDocs((prev) => prev.filter((d) => d.id !== docId))
      setSuccess('Document permanently deleted.')
      showToast({ type: 'info', title: 'Document Deleted', message: 'Document permanently removed.' })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to delete document.')
      setError(msg)
      showToast({ type: 'error', title: 'Delete Failed', message: msg })
    }
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">My Documents &amp; OCR Review</h1>
        <p className="text-xs text-ink-muted mt-1">
          Upload marks memos, income certificates, category certificates, bonafide, or domicile certificates (PDF, JPG, PNG up to 5 MB).
        </p>
      </div>

      <Alert
        type="info"
        title="Document Privacy Notice"
        message="Your uploaded files remain private to your account. Automated text reading helps pre-check your details—always verify extracted numbers before saving."
      />

      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload Form */}
        <form
          onSubmit={handleUpload}
          className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <FileUp className="w-4 h-4 text-secondary" />
            <span>Upload Document</span>
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="docType" className="block text-xs font-semibold text-primary">
              Document Type (Optional — auto-detected if blank)
            </label>
            <select
              id="docType"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
            >
              {DOCUMENT_TYPES.map((dt) => (
                <option key={dt || 'auto'} value={dt}>
                  {dt || 'Auto-detect from document text'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="docFile" className="block text-xs font-semibold text-primary">
              Select PDF, JPG, or PNG
            </label>
            <input
              id="docFile"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-ink-muted file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary hover:file:bg-primary-100"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pdfPassword" className="block text-xs font-semibold text-primary">
              Document / PDF Password (Optional — required on Preview)
            </label>
            <div className="relative">
              <input
                id="pdfPassword"
                type={showPdfPassword ? 'text' : 'password'}
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
                placeholder="Set or enter PDF password to protect & verify"
                className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
              />
              <button
                type="button"
                onClick={() => setShowPdfPassword((s) => !s)}
                aria-label={showPdfPassword ? 'Hide PDF password' : 'Show PDF password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-primary"
              >
                {showPdfPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {pdfPassword.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="confirmPdfPassword" className="block text-xs font-semibold text-primary">
                  Confirm Document Password <span className="text-red-500">*</span>
                </label>
                {confirmPdfPassword.length > 0 && (
                  <span
                    className={`text-[11px] font-bold ${
                      pdfPassword === confirmPdfPassword ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {pdfPassword === confirmPdfPassword ? 'Passwords match' : 'Passwords do not match'}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  id="confirmPdfPassword"
                  type={showConfirmPdfPassword ? 'text' : 'password'}
                  required
                  value={confirmPdfPassword}
                  onChange={(e) => setConfirmPdfPassword(e.target.value)}
                  placeholder="Re-enter document password to verify"
                  className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPdfPassword((s) => !s)}
                  aria-label={showConfirmPdfPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-primary"
                >
                  {showConfirmPdfPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full" disabled={uploading}>
            <FileUp className="w-4 h-4" />
            <span>{uploading ? 'Uploading & Extracting...' : 'Upload & Run OCR'}</span>
          </Button>
        </form>

        {/* Scholarship-Specific Document Checklist */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-primary">Scholarship Document Checklist</h2>
              <p className="text-xs text-ink-muted">
                Compare your uploaded documents against verified scholarship requirements.
              </p>
            </div>
            <select
              value={selectedScholarshipId}
              onChange={(e) => setSelectedScholarshipId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary max-w-xs"
            >
              {scholarships.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.scholarship_name}
                </option>
              ))}
            </select>
          </div>

          {checklist ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-surface rounded-xl px-4 py-2.5 text-xs">
                <span className="font-semibold text-primary">
                  Readiness: {checklist.readiness_percent}%
                </span>
                <span className="font-semibold text-amber-700">
                  {checklist.missing_count} missing document(s)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(checklist.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs"
                  >
                    <span className="font-semibold text-primary">{item.document_name}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold ${
                        item.status === 'Missing'
                          ? 'bg-red-50 text-red-700'
                          : item.status === 'Needs review'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-success-50 text-success'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">Select a scholarship to view its document checklist.</p>
          )}
        </div>
      </div>

      {/* Uploaded Documents List */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-primary">Uploaded Documents ({docs.length})</h2>
        {loading ? (
          <LoadingSpinner label="Loading uploaded documents..." />
        ) : docs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-ink-muted">
            No documents uploaded yet. Upload a PDF, JPG, or PNG marks memo or certificate to extract details and check readiness.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {docs.map((doc) => {
              const fields = doc.extracted_fields || {}
              const comp = doc.comparison || {}
              return (
                <div
                  key={doc.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <FileText className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
                          <span>{doc.document_type}</span>
                          {doc.is_password_protected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              <Lock className="w-2.5 h-2.5" /> Protected
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-ink-subtle">
                          {doc.original_filename} • {Math.max(1, Math.round(doc.file_size / 1024))} KB
                        </p>
                        <p className="text-[11px] text-ink-subtle">{formatDateTime(doc.uploaded_at)}</p>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        doc.status === 'Extraction completed'
                          ? 'bg-success-50 text-success'
                          : doc.status === 'Needs review'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-secondary-50 text-secondary'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </div>

                  {comp.engine_note && (
                    <p className="text-[11px] text-ink-muted bg-surface rounded-lg px-3 py-2 border border-slate-200">
                      {comp.engine_note}
                    </p>
                  )}

                  {Object.keys(fields).length > 0 && (
                    <div className="bg-primary-50/60 border border-blue-100 rounded-xl p-3 space-y-1 text-xs">
                      <p className="font-bold text-primary">Extracted Fields</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(fields).map(([k, v]) => (
                          <span key={k} className="px-2 py-0.5 rounded bg-white border border-blue-100 text-primary">
                            {k}: <strong>{String(v)}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {comp.mismatches?.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                      <p className="font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Profile Mismatch Detected
                      </p>
                      {comp.mismatches.map((m, i) => (
                        <p key={i}>
                          {m.field}: Profile has <strong>{String(m.profile)}</strong>, document has{' '}
                          <strong>{String(m.extracted)}</strong>
                        </p>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-ink-subtle flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{doc.ocr_disclaimer}</span>
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handlePreview(doc)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </Button>
                      {doc.needs_confirmation && (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleConfirm(doc, true)}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Confirm &amp; Sync Profile</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleConfirm(doc, false)}
                          >
                            <span>Mark Reviewed</span>
                          </Button>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 px-2.5 py-1.5 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <DocumentPreviewModal
        documentItem={previewDoc}
        previewUrl={previewUrl}
        previewMime={previewMime}
        needsPassword={previewNeedsPassword}
        onUnlockWithPassword={(pw) => previewDoc && handlePreview(previewDoc, pw)}
        loading={previewLoading}
        error={previewError}
        onClose={closePreview}
      />
    </div>
  )
}
