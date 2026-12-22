import { Link } from 'react-router-dom'
import {
  Building2,
  Calendar,
  IndianRupee,
  ArrowRight,
  ShieldCheck,
  Bookmark,
  Bot,
  FileCheck2,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  AlertTriangle,
  Globe,
  Link2,
} from 'lucide-react'
import StatusBadge from '../common/StatusBadge'
import { formatCurrencyINR, formatDate } from '../../utils/formatters'

function getEligibilityBadgeClass(status) {
  switch (status) {
    case 'Eligible':
      return 'bg-success-50 text-success border border-green-200'
    case 'Not eligible':
    case 'Not Eligible':
      return 'bg-red-50 text-red-700 border border-red-200'
    case 'Insufficient information':
      return 'bg-amber-50 text-amber-800 border border-amber-200'
    default:
      return 'bg-secondary-50 text-secondary border border-blue-200'
  }
}

function getSafeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return null
}

function getSourceSummary(scholarship) {
  const firstSource = Array.isArray(scholarship.sources) && scholarship.sources.length > 0 ? scholarship.sources[0] : null
  const rawUrl = getSafeUrl(firstSource?.source_url || scholarship.source_url || scholarship.official_source_url)
  let domain = null
  if (rawUrl) {
    try {
      domain = new URL(rawUrl).hostname.replace(/^www\./, '')
    } catch {
      domain = rawUrl
    }
  }
  const sourceTypeMap = {
    TAVILY: 'Live Web Search',
    PORTAL: 'Official Portal',
  }
  const sourceLabel = firstSource?.source_type
    ? sourceTypeMap[firstSource.source_type] || 'Official Portal'
    : 'Official Provider Portal'

  return {
    sourceLabel,
    domain: domain || scholarship.provider?.provider_name || 'Official Portal',
    url: rawUrl,
  }
}

export default function ScholarshipCard({
  scholarship,
  eligibilityStatus,
  eligibilityExplanation,
  recommendationScore,
  isSaved = false,
  studentMode = false,
  onViewDetails,
  onCheckEligibility,
  onToggleSave,
  onAskAI,
  onCheckDocuments,
  onTrackApplication,
  detailBasePath = '/scholarships',
}) {
  const isVerified = scholarship.verification_status === 'VERIFIED' && scholarship.admin_approved
  const effectiveStatus = eligibilityStatus || scholarship.eligibility_status
  const effectiveExplanation = eligibilityExplanation || scholarship.eligibility_explanation
  const effectiveScore = recommendationScore ?? scholarship.recommendation_score
  const reqDocs =
    Array.isArray(scholarship.required_documents) && scholarship.required_documents.length > 0
      ? scholarship.required_documents
      : ['Academic marks memo', 'Income certificate', 'Bonafide certificate']
  const portalUrl = getSafeUrl(scholarship.official_source_url || scholarship.source_url)
  const sourceInfo = getSourceSummary(scholarship)

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 sm:p-6 flex flex-col justify-between hover:-translate-y-1 hover:shadow-lg hover:border-secondary/50 transition-all duration-200">
      <div>
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {isVerified ? (
              <StatusBadge status="VERIFIED" customLabel="Verified" />
            ) : (
              <StatusBadge status="PENDING" customLabel="Unverified" />
            )}

            {scholarship.is_expired && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                <AlertTriangle className="w-3 h-3" /> Expired
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {effectiveScore !== undefined && effectiveScore !== null && (
              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-primary-50 text-primary border border-blue-100">
                <Sparkles className="w-3 h-3 text-secondary" />
                {Math.round(effectiveScore)}/100
              </span>
            )}
            {effectiveStatus && (
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${getEligibilityBadgeClass(effectiveStatus)}`}>
                {effectiveStatus}
              </span>
            )}
          </div>
        </div>

        {/* Title & Provider */}
        <h3 className="text-lg font-bold text-primary mb-1.5 line-clamp-2">
          {scholarship.scholarship_name}
        </h3>

        <div className="flex items-center gap-1.5 text-xs font-medium text-ink-muted mb-2.5">
          <Building2 className="w-3.5 h-3.5 text-secondary shrink-0" />
          <span className="truncate">{scholarship.provider?.provider_name || 'Verified Provider'}</span>
          {isVerified && <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />}
        </div>

        {/* Source Provenance & Application URL */}
        <div className="bg-surface border border-slate-200/80 rounded-xl p-2.5 mb-3 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-ink-subtle shrink-0">
              <Globe className="w-3.5 h-3.5 text-secondary" /> Taken From:
            </span>
            <span className="font-semibold text-primary truncate">
              {sourceInfo.domain} ({sourceInfo.sourceLabel})
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-semibold text-ink-subtle shrink-0">
              <Link2 className="w-3.5 h-3.5 text-secondary" /> Apply URL:
            </span>
            {portalUrl ? (
              <a
                href={portalUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-secondary hover:underline truncate"
                title={portalUrl}
              >
                {portalUrl}
              </a>
            ) : (
              <span className="text-ink-subtle">Not provided yet</span>
            )}
          </div>
        </div>

        {/* Benefits & Summary */}
        {scholarship.benefits && (
          <p className="text-xs font-medium text-primary bg-primary-50/70 rounded-lg px-2.5 py-1.5 mb-2.5 line-clamp-2">
            Benefits: {scholarship.benefits}
          </p>
        )}

        <p className="text-sm text-ink-muted leading-relaxed line-clamp-2 mb-3">
          {effectiveExplanation || scholarship.eligibility_summary}
        </p>

        {/* Award & Deadline */}
        <div className="grid grid-cols-2 gap-3 bg-surface rounded-xl p-3 text-xs mb-3">
          <div className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-primary shrink-0" />
            <div>
              <p className="text-ink-subtle">Award</p>
              <p className="font-semibold text-primary">{formatCurrencyINR(scholarship.scholarship_amount)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-secondary shrink-0" />
            <div>
              <p className="text-ink-subtle">Deadline</p>
              <p className="font-semibold text-primary">{formatDate(scholarship.application_deadline)}</p>
            </div>
          </div>
        </div>

        {/* Required Documents */}
        <div className="mb-3">
          <p className="text-[11px] font-semibold text-ink-subtle uppercase tracking-wide mb-1">
            Documents Required
          </p>
          <div className="flex flex-wrap gap-1">
            {reqDocs.slice(0, 4).map((doc) => (
              <span
                key={doc}
                className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-ink-muted font-medium"
              >
                {doc}
              </span>
            ))}
            {reqDocs.length > 4 && (
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-ink-subtle">
                +{reqDocs.length - 4} more
              </span>
            )}
          </div>
        </div>

        {/* Verification Timestamp */}
        <div className="flex items-center justify-between text-[11px] text-ink-subtle mb-3">
          <span>
            {scholarship.education_level}
            {scholarship.geographic_restrictions ? ` • ${scholarship.geographic_restrictions}` : ''}
          </span>
          <span>
            Verified: {scholarship.last_verified_at ? formatDate(scholarship.last_verified_at) : 'Pending'}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      {studentMode ? (
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onViewDetails?.(scholarship)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-primary hover:bg-slate-50"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onCheckEligibility?.(scholarship)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-primary-50 text-xs font-semibold text-primary hover:bg-primary-100"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
            <span>Check Eligibility</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleSave?.(scholarship)}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              isSaved
                ? 'bg-secondary text-white border-secondary'
                : 'border-slate-200 text-ink-muted hover:bg-slate-50 hover:text-primary'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isSaved ? 'Saved' : 'Save Scholarship'}</span>
          </button>

          <button
            type="button"
            onClick={() => onAskAI?.(scholarship)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-blue-200 bg-secondary-50 text-xs font-semibold text-secondary hover:bg-blue-100"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => onCheckDocuments?.(scholarship)}
            className="col-span-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-ink-muted hover:bg-slate-50 hover:text-primary"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-secondary" />
            <span>Check Documents</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <span className="text-xs font-medium text-ink-subtle">
            {scholarship.education_level}
            {scholarship.scholarship_category ? ` • ${scholarship.scholarship_category}` : ''}
          </span>
          <Link
            to={`${detailBasePath}/${scholarship.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:text-secondary-700"
          >
            <span>View Details</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  )
}
