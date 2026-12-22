import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  FileCheck2,
  ClipboardList,
  Bot,
  ShieldCheck,
} from 'lucide-react'
import Modal from '../common/Modal'
import Button from '../common/Button'
import { formatCurrencyINR, formatDate } from '../../utils/formatters'

export function ScholarshipDetailModal({ scholarship, isOpen, onClose, onStartTracking }) {
  const navigate = useNavigate()
  if (!scholarship) return null
  const rawUrl = scholarship.official_source_url || scholarship.source_url
  const portalUrl = rawUrl && /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : null
  const reqDocs =
    Array.isArray(scholarship.required_documents) && scholarship.required_documents.length > 0
      ? scholarship.required_documents
      : ['Academic marks memo', 'Income certificate', 'Bonafide certificate']
  const firstSource = Array.isArray(scholarship.sources) && scholarship.sources.length > 0 ? scholarship.sources[0] : null
  const sourceUrl = firstSource?.source_url && /^https?:\/\//i.test(firstSource.source_url) ? firstSource.source_url : portalUrl

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={scholarship.scholarship_name} maxWidth="max-w-2xl">
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-primary-50 text-primary">
            <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
            {scholarship.provider?.provider_name} ({scholarship.verification_status})
          </span>
          <span className="text-xs text-ink-subtle">
            Verified: {scholarship.last_verified_at ? formatDate(scholarship.last_verified_at) : 'Pending'}
          </span>
        </div>

        <div className="bg-surface border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs">
          <p>
            <strong className="text-primary">Taken From (Source):</strong>{' '}
            {firstSource?.source_type === 'TAVILY'
              ? 'Live Web Search'
              : 'Official Portal'}{' '}
            {sourceUrl && (
              <a href={sourceUrl} target="_blank" rel="noreferrer" className="text-secondary hover:underline break-all ml-1">
                ({sourceUrl})
              </a>
            )}
          </p>
          <p>
            <strong className="text-primary">Application URL:</strong>{' '}
            {portalUrl ? (
              <a href={portalUrl} target="_blank" rel="noreferrer" className="text-secondary hover:underline break-all">
                {portalUrl}
              </a>
            ) : (
              <span className="text-ink-subtle">Not provided yet</span>
            )}
          </p>
        </div>

        <p className="text-ink-muted leading-relaxed">{scholarship.description}</p>

        {scholarship.benefits && (
          <div className="bg-primary-50/60 border border-blue-100 rounded-xl p-3.5">
            <p className="text-xs font-bold text-primary mb-0.5">Scholarship Benefits</p>
            <p className="text-ink-muted">{scholarship.benefits}</p>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface rounded-xl p-3.5 text-xs">
          <div>
            <p className="text-ink-subtle">Award</p>
            <p className="font-bold text-primary">{formatCurrencyINR(scholarship.scholarship_amount)}</p>
          </div>
          <div>
            <p className="text-ink-subtle">Education Level</p>
            <p className="font-bold text-primary">{scholarship.education_level}</p>
          </div>
          <div>
            <p className="text-ink-subtle">Scope</p>
            <p className="font-bold text-primary">{scholarship.geographic_restrictions || 'All India'}</p>
          </div>
          <div>
            <p className="text-ink-subtle">Deadline</p>
            <p className="font-bold text-primary">{formatDate(scholarship.application_deadline)}</p>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-primary mb-1">Eligibility Summary</p>
          <p className="text-ink-muted bg-surface rounded-xl p-3 border border-slate-200">
            {scholarship.eligibility_summary}
          </p>
        </div>

        {reqDocs.length > 0 && (
          <div>
            <p className="text-xs font-bold text-primary mb-1.5">Required Documents</p>
            <div className="flex flex-wrap gap-1.5">
              {reqDocs.map((d) => (
                <span key={d} className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium text-ink-muted">
                  {d}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose()
                navigate(
                  `/student/assistant?scholarshipId=${scholarship.id}&q=${encodeURIComponent(
                    `What are the eligibility criteria and required documents for ${scholarship.scholarship_name}?`
                  )}`
                )
              }}
            >
              <Bot className="w-4 h-4" />
              <span>Ask AI</span>
            </Button>
            {onStartTracking && (
              <Button variant="outline" size="sm" onClick={() => onStartTracking(scholarship)}>
                <ClipboardList className="w-4 h-4" />
                <span>Track Application</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export function EligibilityModal({ result, isOpen, onClose }) {
  if (!result) return null
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Eligibility Check: ${result.scholarship_name}`} maxWidth="max-w-xl">
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between bg-surface rounded-xl p-4 border border-slate-200">
          <div>
            <p className="text-xs text-ink-subtle">Rule-Based Classification</p>
            <p className="text-lg font-extrabold text-primary">{result.status}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-ink-subtle">Rule Match</p>
            <p className="text-lg font-extrabold text-secondary">{result.match_score}%</p>
          </div>
        </div>

        <p className="text-ink-muted leading-relaxed">{result.explanation}</p>

        {result.matched_rules?.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-success">Satisfied Criteria</p>
            <ul className="space-y-1">
              {result.matched_rules.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-ink-muted">
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.failed_rules?.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-red-700">Unmet Criteria</p>
            <ul className="space-y-1">
              {result.failed_rules.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-red-700">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.missing_fields?.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
              <AlertTriangle className="w-4 h-4" />
              <span>Missing Profile Information</span>
            </div>
            <p className="text-xs text-amber-800">
              Please update: {result.missing_fields.join(', ')}
            </p>
            <Link
              to="/student/profile"
              onClick={onClose}
              className="inline-block text-xs font-bold text-secondary hover:underline"
            >
              Complete Profile Now &rarr;
            </Link>
          </div>
        )}
      </div>
    </Modal>
  )
}

export function DocumentChecklistModal({ checklist, isOpen, onClose }) {
  if (!checklist) return null
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Document Checklist: ${checklist.scholarship_name}`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-center justify-between bg-surface rounded-xl p-4 border border-slate-200">
          <div>
            <p className="text-xs text-ink-subtle">Document Readiness</p>
            <p className="text-lg font-extrabold text-primary">{checklist.readiness_percent}% Ready</p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            {checklist.missing_count} Missing
          </span>
        </div>

        <ul className="space-y-2.5">
          {(checklist.items || []).map((item, idx) => (
            <li
              key={idx}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
            >
              <div className="flex items-center gap-2.5">
                <FileCheck2
                  className={`w-4 h-4 shrink-0 ${
                    item.status === 'Missing' ? 'text-amber-600' : 'text-success'
                  }`}
                />
                <div>
                  <p className="font-semibold text-primary text-xs">{item.document_name}</p>
                  {item.original_filename && (
                    <p className="text-[11px] text-ink-subtle">{item.original_filename}</p>
                  )}
                </div>
              </div>
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                  item.status === 'Missing'
                    ? 'bg-red-50 text-red-700'
                    : item.status === 'Needs review'
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-success-50 text-success'
                }`}
              >
                {item.status}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <Link
            to="/student/documents"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-700"
          >
            <span>Upload / Manage Documents</span>
          </Link>
        </div>
      </div>
    </Modal>
  )
}
