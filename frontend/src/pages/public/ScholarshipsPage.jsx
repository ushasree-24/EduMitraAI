import { useEffect, useState } from 'react'
import { Search, Filter, ShieldCheck, FlaskConical, RotateCcw } from 'lucide-react'
import { scholarshipService } from '../../services/scholarshipService'
import { extractErrorMessage } from '../../services/api'
import {
  CATEGORY_OPTIONS,
  COURSE_GROUPS,
  EDUCATION_LEVEL_OPTIONS,
  getCoursesForEducationLevel,
} from '../../constants/profileOptions'
import ScholarshipCard from '../../components/cards/ScholarshipCard'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import EmptyState from '../../components/common/EmptyState'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'

const INITIAL_FILTERS = {
  q: '',
  education_level: '',
  course: '',
  scholarship_category: '',
  provider_type: '',
  deadline_before: '',
}

export default function ScholarshipsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [scholarships, setScholarships] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchScholarships = async (activeFilters = filters) => {
    setLoading(true)
    setError('')
    try {
      const data = await scholarshipService.listVerified(activeFilters)
      setScholarships(data.items || [])
      setTotal(data.total || 0)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load scholarships right now.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchScholarships(INITIAL_FILTERS)
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    fetchScholarships(filters)
  }

  const handleReset = () => {
    setFilters(INITIAL_FILTERS)
    fetchScholarships(INITIAL_FILTERS)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-success bg-success-50 border border-green-200 px-3 py-1 rounded-full mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified & Admin-Approved Listings Only</span>
          </div>
          <h1 className="text-3xl font-extrabold text-primary">Explore Verified Scholarships</h1>
          <p className="text-sm text-ink-muted mt-1">
            Only scholarships that have passed provider authenticity checks and administrative approval appear
            here.
          </p>
        </div>
        <p className="text-sm font-semibold text-primary">
          Showing <span className="text-secondary">{total}</span> approved {total === 1 ? 'record' : 'records'}
        </p>
      </div>

      {/* Search & Filters */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="md:col-span-2 lg:col-span-2 relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search title, provider, eligibility..."
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-secondary"
            />
          </div>

          <select
            aria-label="Filter by Education Level"
            value={filters.education_level}
            onChange={(e) => {
              const nextLevel = e.target.value
              const validCourses = getCoursesForEducationLevel(nextLevel)
              setFilters({
                ...filters,
                education_level: nextLevel,
                course: nextLevel && !validCourses.includes(filters.course) ? '' : filters.course,
              })
            }}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-secondary"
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
            value={filters.course}
            onChange={(e) => setFilters({ ...filters, course: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Courses</option>
            {filters.education_level ? (
              getCoursesForEducationLevel(filters.education_level).map((c) => (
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
            value={filters.provider_type}
            onChange={(e) => setFilters({ ...filters, provider_type: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-secondary"
          >
            <option value="">All Provider Types</option>
            <option value="Government">Government</option>
            <option value="University">University</option>
            <option value="Institutional">Institutional</option>
            <option value="Private">Private</option>
            <option value="Trust / Foundation">Trust / Foundation</option>
          </select>

          <input
            type="date"
            title="Application deadline before"
            value={filters.deadline_before}
            onChange={(e) => setFilters({ ...filters, deadline_before: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:border-secondary"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by Category"
              value={filters.scholarship_category}
              onChange={(e) => setFilters({ ...filters, scholarship_category: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white focus:outline-none focus:border-secondary"
            >
              <option value="">All Categories</option>
              <option value="Merit">Merit-Based</option>
              <option value="Need-Based">Need-Based</option>
              <option value="Engineering">Engineering / Technical</option>
              <option value="Women">Women in STEM</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat === 'General / OC' ? 'General' : cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Filter className="w-3.5 h-3.5" />
              <span>Apply Filters</span>
            </Button>
          </div>
        </div>
      </form>

      {error && <Alert type="error" message={error} />}

      {loading ? (
        <LoadingSpinner label="Fetching verified scholarships..." />
      ) : scholarships.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title="No Verified Scholarships Match Your Criteria"
          description="Our database currently has no verified and admin-approved scholarships matching these filters. Administrators can verify providers and approve listings from the Admin Console."
          action={
            <Button variant="outline" onClick={handleReset}>
              Clear All Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {scholarships.map((item) => (
            <ScholarshipCard key={item.id} scholarship={item} />
          ))}
        </div>
      )}
    </div>
  )
}
