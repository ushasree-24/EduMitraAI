import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  IndianRupee,
  GraduationCap,
  ShieldCheck,
  BookOpen,
} from 'lucide-react'
import { scholarshipService } from '../../services/scholarshipService'
import { extractErrorMessage } from '../../services/api'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import StatusBadge from '../../components/common/StatusBadge'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import { formatCurrencyINR, formatDate } from '../../utils/formatters'

export default function ScholarshipDetailPage() {
  const { id } = useParams()
  const [scholarship, setScholarship] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const data = await scholarshipService.getVerifiedById(id)
        setScholarship(data)
      } catch (err) {
        setError(extractErrorMessage(err, 'Scholarship details could not be loaded.'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  if (loading) return <LoadingSpinner label="Loading verified scholarship details..." />

  if (error || !scholarship) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-4">
        <Alert type="error" message={error || 'Verified scholarship not found.'} />
        <Link to="/scholarships" className="inline-flex items-center gap-2 text-sm font-semibold text-secondary">
          <ArrowLeft className="w-4 h-4" /> Back to Scholarships
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6 animate-fade-in">
      <Link
        to="/scholarships"
        className="inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:text-secondary-700"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Verified Scholarships</span>
      </Link>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status="VERIFIED" customLabel="Verified & Admin Approved" />
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary-50 text-primary">
              {scholarship.application_status}
            </span>
          </div>
          <span className="text-xs text-ink-subtle">Record ID: #{scholarship.id}</span>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-primary mb-2">
            {scholarship.scholarship_name}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-sm text-ink-muted">
            <span className="flex items-center gap-1.5 font-medium">
              <Building2 className="w-4 h-4 text-secondary" />
              {scholarship.provider?.provider_name} ({scholarship.provider?.provider_type})
            </span>
            <span className="flex items-center gap-1 text-success font-medium">
              <ShieldCheck className="w-4 h-4" /> Provider {scholarship.provider?.verification_status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-surface rounded-2xl p-5 border border-slate-200">
          <div>
            <p className="text-xs text-ink-subtle flex items-center gap-1 mb-1">
              <IndianRupee className="w-3.5 h-3.5" /> Award Amount
            </p>
            <p className="text-sm font-bold text-primary">{formatCurrencyINR(scholarship.scholarship_amount)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle flex items-center gap-1 mb-1">
              <GraduationCap className="w-3.5 h-3.5" /> Education Level
            </p>
            <p className="text-sm font-bold text-primary">{scholarship.education_level}</p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle flex items-center gap-1 mb-1">
              <BookOpen className="w-3.5 h-3.5" /> Course / Category
            </p>
            <p className="text-sm font-bold text-primary">
              {scholarship.course || 'All Courses'} • {scholarship.scholarship_category || 'General'}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle flex items-center gap-1 mb-1">
              <Calendar className="w-3.5 h-3.5" /> Deadline
            </p>
            <p className="text-sm font-bold text-primary">{formatDate(scholarship.application_deadline)}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-primary mb-2">Overview</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{scholarship.description}</p>
          </div>

          <div className="bg-primary-50/60 border border-blue-100 rounded-2xl p-5">
            <h2 className="text-base font-bold text-primary mb-1.5">Eligibility Summary</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{scholarship.eligibility_summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-surface border border-slate-200 rounded-2xl p-4 space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-primary">Source &amp; Application URL</h3>
              <p className="text-ink-muted">
                <strong className="text-primary">Taken From:</strong>{' '}
                {scholarship.sources?.[0]?.source_type === 'TAVILY'
                  ? 'Live Web Search'
                  : 'Official Provider Portal'}
              </p>
              <p className="text-ink-muted break-all">
                <strong className="text-primary">Application URL:</strong>{' '}
                {scholarship.official_source_url || scholarship.source_url ? (
                  <a
                    href={scholarship.official_source_url || scholarship.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-secondary hover:underline"
                  >
                    {scholarship.official_source_url || scholarship.source_url}
                  </a>
                ) : (
                  'Not provided yet'
                )}
              </p>
            </div>

            <div className="bg-surface border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-primary">Documents Required</h3>
              <div className="flex flex-wrap gap-1.5">
                {(scholarship.required_documents?.length
                  ? scholarship.required_documents
                  : ['Academic marks memo', 'Income certificate', 'Bonafide certificate']
                ).map((doc) => (
                  <span key={doc} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-medium text-ink-muted">
                    {doc}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
          {scholarship.official_source_url ? (
            <a
              href={scholarship.official_source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:underline"
            >
              <span>Visit Official Source URL</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : (
            <span className="text-xs text-ink-subtle">Official URL pending source attachment.</span>
          )}

          <Link to="/student/eligibility">
            <Button variant="primary">Check My Eligibility</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
