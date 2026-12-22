import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Search, ShieldCheck, Globe } from 'lucide-react'
import { scholarshipService } from '../../services/scholarshipService'
import { module2Service } from '../../services/module2Service'
import { extractErrorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import {
  COURSE_GROUPS,
  EDUCATION_LEVEL_OPTIONS,
  INDIAN_STATES,
  getCoursesForEducationLevel,
} from '../../constants/profileOptions'
import ScholarshipCard from '../../components/cards/ScholarshipCard'
import {
  DocumentChecklistModal,
  EligibilityModal,
  ScholarshipDetailModal,
} from '../../components/modals/ScholarshipActionModals'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import EmptyState from '../../components/common/EmptyState'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'

export default function StudentDiscoverPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [q, setQ] = useState(searchParams.get('q') || '')
  const [educationLevel, setEducationLevel] = useState('')
  const [course, setCourse] = useState('')
  const [location, setLocation] = useState('')
  const [scholarshipType, setScholarshipType] = useState('')
  const [eligibilityFilter, setEligibilityFilter] = useState('')
  const [deadlineWindow, setDeadlineWindow] = useState('')
  const [includeWebSearch, setIncludeWebSearch] = useState(false)

  const [scholarships, setScholarships] = useState([])
  const [savedIds, setSavedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [detailItem, setDetailItem] = useState(null)
  const [eligResult, setEligResult] = useState(null)
  const [checklistResult, setChecklistResult] = useState(null)

  const runSearch = async (useAgentSearch = false) => {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const [savedRes, eligRes] = await Promise.all([
        module2Service.getSavedScholarships().catch(() => ({ items: [] })),
        module2Service.checkEligibility().catch(() => ({ results: [] })),
      ])
      setSavedIds(new Set((savedRes.items || []).map((s) => s.id)))
      const eligMap = new Map((eligRes.results || []).map((e) => [e.scholarship_id, e]))

      let items = []
      if (useAgentSearch || includeWebSearch) {
        const res = await module2Service.searchScholarships({
          query: q,
          education_level: educationLevel || null,
          course: course || null,
          location: location || null,
          scholarship_type: scholarshipType || null,
          include_web_search: includeWebSearch,
          include_unverified: includeWebSearch,
        })
        items = res.items || []
        if (res.web_search_notice) setNotice(res.web_search_notice)
      } else {
        const data = await scholarshipService.listVerified({
          q,
          education_level: educationLevel,
          course,
          location,
          scholarship_type: scholarshipType,
          deadline_window: deadlineWindow,
        })
        items = (data.items || []).map((item) => {
          const ev = eligMap.get(item.id)
          return ev
            ? {
                ...item,
                eligibility_status: ev.status,
                eligibility_explanation: ev.explanation,
                match_score: ev.match_score,
              }
            : item
        })
      }

      if (eligibilityFilter) {
        items = items.filter((it) => it.eligibility_status === eligibilityFilter)
      }
      setScholarships(items)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to fetch scholarships.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runSearch(false)
  }, [searchParams])

  const handleToggleSave = async (scholarship) => {
    try {
      if (savedIds.has(scholarship.id)) {
        await module2Service.unsaveScholarship(scholarship.id)
        setSavedIds((prev) => {
          const next = new Set(prev)
          next.delete(scholarship.id)
          return next
        })
        showToast({ type: 'info', title: 'Scholarship Unsaved', message: `Removed "${scholarship.scholarship_name}".` })
      } else {
        await module2Service.saveScholarship(scholarship.id)
        setSavedIds((prev) => new Set(prev).add(scholarship.id))
        showToast({ type: 'success', title: 'Scholarship Saved', message: `Saved "${scholarship.scholarship_name}".` })
      }
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to update saved scholarship.')
      setError(msg)
      showToast({ type: 'error', title: 'Save Failed', message: msg })
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">Discover Scholarships</h1>
          <p className="text-xs text-ink-muted mt-1">
            Filter verified opportunities by education level, location, type, eligibility status, and deadline.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-primary bg-white border border-slate-200 rounded-xl px-3.5 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeWebSearch}
            onChange={(e) => setIncludeWebSearch(e.target.checked)}
            className="rounded border-slate-300 text-secondary"
          />
          <Globe className="w-4 h-4 text-secondary" />
          <span>Enable Tavily Web Search</span>
        </label>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          runSearch(true)
        }}
        className="bg-white rounded-2xl border border-slate-200 shadow-card p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search scholarships by name, provider, course, or state..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-secondary"
            />
          </div>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            aria-label="Filter by Education Level"
            value={educationLevel}
            onChange={(e) => {
              const nextLevel = e.target.value
              const validCourses = getCoursesForEducationLevel(nextLevel)
              setEducationLevel(nextLevel)
              if (nextLevel && !validCourses.includes(course)) setCourse('')
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Education Levels</option>
            {EDUCATION_LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Courses</option>
            {educationLevel ? (
              getCoursesForEducationLevel(educationLevel).map((c) => (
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

          <select
            aria-label="Filter by Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Locations / States</option>
            <option value="All India">All India</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={scholarshipType}
            onChange={(e) => setScholarshipType(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Scholarship Types</option>
            <option value="Central Government">Central Government</option>
            <option value="State Government">State Government</option>
            <option value="Institutional">Institutional</option>
            <option value="Private">Private</option>
          </select>

          <select
            value={eligibilityFilter}
            onChange={(e) => setEligibilityFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Eligibility Statuses</option>
            <option value="Eligible">Eligible</option>
            <option value="Potentially eligible">Potentially eligible</option>
            <option value="Insufficient information">Insufficient information</option>
            <option value="Not eligible">Not eligible</option>
          </select>

          <select
            value={deadlineWindow}
            onChange={(e) => setDeadlineWindow(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">Any Deadline</option>
            <option value="active">Active (Not Expired)</option>
            <option value="7d">Closing in 7 Days</option>
            <option value="30d">Closing in 30 Days</option>
            <option value="60d">Closing in 60 Days</option>
          </select>
        </div>
      </form>

      {notice && <Alert type="info" message={notice} />}
      {error && <Alert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner label="Searching and evaluating scholarships..." />
      ) : scholarships.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No Matching Scholarships Found"
          description="Try broadening your filters or enable Tavily Web Search when configured."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {scholarships.map((item) => (
            <ScholarshipCard
              key={item.id}
              scholarship={item}
              studentMode
              isSaved={savedIds.has(item.id)}
              onViewDetails={setDetailItem}
              onCheckEligibility={async (sch) => {
                const res = await module2Service.checkEligibility(sch.id)
                if (res.results?.length) setEligResult(res.results[0])
              }}
              onToggleSave={handleToggleSave}
              onAskAI={(sch) =>
                navigate(
                  `/student/assistant?scholarshipId=${sch.id}&q=${encodeURIComponent(
                    `Am I eligible for ${sch.scholarship_name}?`
                  )}`
                )
              }
              onCheckDocuments={async (sch) => {
                const c = await module2Service.getDocumentChecklist(sch.id)
                setChecklistResult(c)
              }}
              onTrackApplication={async (sch) => {
                await module2Service.createApplication({
                  scholarship_id: sch.id,
                  status: 'Preparing documents',
                })
                showToast({
                  type: 'success',
                  celebrate: true,
                  title: 'Scholarship Applied!',
                  message: `Added "${sch.scholarship_name}" to Application Tracker.`,
                })
              }}
            />
          ))}
        </div>
      )}

      <ScholarshipDetailModal
        scholarship={detailItem}
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        onStartTracking={async (sch) => {
          await module2Service.createApplication({ scholarship_id: sch.id, status: 'Preparing documents' })
          showToast({
            type: 'success',
            celebrate: true,
            title: 'Scholarship Applied!',
            message: `Tracking "${sch.scholarship_name}" in Application Tracker.`,
          })
          navigate('/student/applications')
        }}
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
