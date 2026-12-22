import { useEffect, useState } from 'react'
import { Download, ExternalLink, Eye, EyeOff, FileText, Lock } from 'lucide-react'
import { extractErrorMessage } from '../../services/api'
import Modal from '../common/Modal'
import LoadingSpinner from '../common/LoadingSpinner'
import Alert from '../common/Alert'
import Button from '../common/Button'

export async function readPreviewError(err, fallback = 'Unable to load document preview.') {
  if (err?.response?.data instanceof Blob) {
    try {
      const parsed = JSON.parse(await err.response.data.text())
      if (parsed?.detail) return parsed.detail
    } catch {
      // Ignore non-JSON blob error body
    }
  }
  return extractErrorMessage(err, fallback)
}

export default function DocumentPreviewModal({
  documentItem,
  previewUrl,
  previewMime = '',
  needsPassword = false,
  onUnlockWithPassword,
  loading,
  error,
  onClose,
}) {
  const [unlockPassword, setUnlockPassword] = useState('')
  const [showUnlockPassword, setShowUnlockPassword] = useState(false)

  useEffect(() => {
    setUnlockPassword('')
    setShowUnlockPassword(false)
  }, [documentItem?.id])

  if (!documentItem && !loading && !error) return null

  const mime = (previewMime || documentItem?.mime_type || '').toLowerCase()
  const fname = (documentItem?.original_filename || '').toLowerCase()
  const isImage = mime.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(fname)
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(fname)

  return (
    <Modal
      isOpen={Boolean(documentItem || loading || error)}
      onClose={onClose}
      title={
        documentItem
          ? `Document Preview: ${documentItem.original_filename}`
          : 'Loading Document Preview'
      }
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {loading ? (
          <LoadingSpinner label="Loading document preview..." />
        ) : needsPassword ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-primary">Password-Protected PDF</h4>
                <p className="text-xs text-ink-muted mt-0.5">
                  {error || 'Enter the PDF password to unlock and preview this file.'}
                </p>
              </div>
            </div>

            {onUnlockWithPassword && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (unlockPassword.trim()) {
                    onUnlockWithPassword(unlockPassword)
                  }
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <div className="relative flex-1">
                  <input
                    type={showUnlockPassword ? 'text' : 'password'}
                    aria-label="PDF preview password"
                    value={unlockPassword}
                    onChange={(e) => setUnlockPassword(e.target.value)}
                    placeholder="Enter PDF password..."
                    className="w-full rounded-xl border border-amber-300 bg-white pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:border-secondary"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowUnlockPassword((s) => !s)}
                    aria-label={showUnlockPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-primary"
                  >
                    {showUnlockPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Button type="submit" variant="primary" size="md">
                  Unlock &amp; Preview
                </Button>
              </form>
            )}
          </div>
        ) : error ? (
          <Alert type="error" message={error} />
        ) : previewUrl ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted bg-surface rounded-xl px-4 py-2.5 border border-slate-200">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-secondary" />
                <span className="font-semibold text-primary">{documentItem?.document_type}</span>
                {documentItem?.student_name && (
                  <span>&bull; Uploaded by {documentItem.student_name}</span>
                )}
              </div>
              <span>
                {documentItem?.file_size
                  ? `${Math.max(1, Math.round(documentItem.file_size / 1024))} KB`
                  : ''}
              </span>
            </div>

            {isImage ? (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt={documentItem?.original_filename || 'Uploaded document preview'}
                  className="max-h-[65vh] w-auto rounded-xl object-contain shadow-xs"
                />
              </div>
            ) : isPdf ? (
              <iframe
                src={previewUrl}
                title={documentItem?.original_filename || 'PDF Document Preview'}
                className="w-full h-[65vh] rounded-2xl border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="p-8 text-center bg-surface rounded-2xl border border-slate-200 text-sm text-ink-muted">
                Inline preview is unavailable for this format. Use Open in New Tab or Download below.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-primary hover:bg-slate-50 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in New Tab</span>
              </a>
              <a
                href={previewUrl}
                download={documentItem?.original_filename || 'document'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-secondary-600 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
              <Button variant="primary" size="sm" onClick={onClose}>
                Close Preview
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  )
}
