import { useEffect, useMemo, useState } from 'react'
import {
  Briefcase,
  Camera,
  GraduationCap,
  MapPin,
  Save,
  ShieldCheck,
  Trash2,
  UserCircle,
} from 'lucide-react'
import { studentService } from '../../services/studentService'
import { extractErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../context/ToastContext'
import FormInput from '../../components/forms/FormInput'
import Button from '../../components/common/Button'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import StudentAvatar from '../../components/common/StudentAvatar'
import {
  ACADEMIC_YEAR_OPTIONS,
  BRANCH_OPTIONS,
  CATEGORY_OPTIONS,
  COURSE_GROUPS,
  COURSE_OPTIONS,
  EDUCATION_LEVEL_OPTIONS,
  GENDER_OPTIONS,
  INDIAN_STATES,
  STATE_DISTRICTS,
  getCoursesForEducationLevel,
  matchOptionValue,
} from '../../constants/profileOptions'

const STATE_ALIASES = {
  ts: 'Telangana',
  telangana: 'Telangana',
  ap: 'Andhra Pradesh',
  andhrapradesh: 'Andhra Pradesh',
}

const DISTRICT_ALIASES = {
  kairmnagar: 'Karimnagar',
  karimnagar: 'Karimnagar',
  hyd: 'Hyderabad',
  hyderabad: 'Hyderabad',
  warangal: 'Warangal',
}

const COURSE_ALIASES = {
  btech: 'B.Tech',
  be: 'B.E.',
  bsc: 'B.Sc',
  mtech: 'M.Tech',
  msc: 'M.Sc',
}

const CATEGORY_ALIASES = {
  oc: 'General / OC',
  general: 'General / OC',
  opencategory: 'General / OC',
  ur: 'General / OC',
}

const BRANCH_ALIASES = {
  cse: 'Computer Science & Engineering (CSE)',
  ece: 'Electronics & Communication (ECE)',
  eee: 'Electrical & Electronics (EEE)',
  it: 'Information Technology (IT)',
  mech: 'Mechanical Engineering',
  civil: 'Civil Engineering',
  aiml: 'Artificial Intelligence & ML (AIML)',
}

const YEAR_ALIASES = {
  '1styear': '1st Year',
  '2ndyear': '2nd Year',
  '3rdyear': '3rd Year',
  '4thyear': '4th Year',
  '5thyear': '5th Year',
  finalyear: 'Final Year',
}

function SelectField({ id, label, value, onChange, options = [], groups = null, placeholder, helper, required = true, error }) {
  const safeOptions = useMemo(() => {
    const flatOptions = groups ? groups.flatMap((g) => g.courses || g.options || []) : options
    if (value && !flatOptions.includes(value)) {
      return [value, ...options]
    }
    return options
  }, [options, groups, value])

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-primary">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <select
        id={id}
        name={id}
        value={value}
        onChange={onChange}
        required={required}
        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-ink bg-white transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-400 focus:ring-red-200'
            : 'border-slate-300 focus:border-secondary focus:ring-secondary/15'
        }`}
      >
        <option value="">{placeholder}</option>
        {groups ? (
          <>
            {value && !groups.some((g) => (g.courses || g.options || []).includes(value)) && (
              <option value={value}>{value}</option>
            )}
            {groups.map((grp) => (
              <optgroup key={grp.category} label={grp.category}>
                {(grp.courses || grp.options || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </optgroup>
            ))}
          </>
        ) : (
          safeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))
        )}
      </select>
      {helper && !error && <p className="text-[11px] text-ink-subtle">{helper}</p>}
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
    </div>
  )
}

const MANDATORY_PROFILE_FIELDS = [
  ['full_name', 'Full Name'],
  ['phone', 'Phone Number'],
  ['date_of_birth', 'Date of Birth'],
  ['gender', 'Gender'],
  ['category', 'Category'],
  ['state', 'State / Union Territory'],
  ['city', 'District / City'],
  ['education_level', 'Education Level'],
  ['course', 'Course / Degree'],
  ['branch', 'Branch / Specialization'],
  ['institution', 'Institution Name'],
  ['academic_year', 'Academic Year'],
  ['cgpa', 'CGPA'],
  ['annual_family_income', 'Annual Family Income'],
]

export default function StudentProfilePage() {
  const { refreshUser, profilePhotoUrl } = useAuth()
  const { showToast } = useToast()
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true)
      try {
        const data = await studentService.getProfile()
        const normalizedState = matchOptionValue(data.state, INDIAN_STATES, STATE_ALIASES)
        const stateDistrictList = STATE_DISTRICTS[normalizedState] || []
        const normalizedDistrict = matchOptionValue(
          data.city,
          stateDistrictList,
          DISTRICT_ALIASES,
        )
        setForm({
          full_name: data.full_name || '',
          phone: data.phone || '',
          date_of_birth: data.date_of_birth || '',
          state: normalizedState,
          city: normalizedDistrict,
          education_level: matchOptionValue(data.education_level, EDUCATION_LEVEL_OPTIONS, {
            highschool: 'Class 11-12 / Intermediate',
            class10: 'Class 10 / High School',
            class10highschool: 'Class 10 / High School',
            class1112intermediate: 'Class 11-12 / Intermediate',
            intermediate: 'Class 11-12 / Intermediate',
            diploma: 'Diploma / Polytechnic',
            diplomaiti: 'Diploma / Polytechnic',
            polytechnicdiploma: 'Diploma / Polytechnic',
            btech: 'Undergraduate',
            be: 'Undergraduate',
            mtech: 'Postgraduate',
            msc: 'Postgraduate',
            phd: 'PhD / Doctoral',
            phddoctoral: 'PhD / Doctoral',
          }),
          course: matchOptionValue(data.course, COURSE_OPTIONS, COURSE_ALIASES),
          branch: matchOptionValue(data.branch, BRANCH_OPTIONS, BRANCH_ALIASES),
          institution: data.institution || '',
          academic_year: matchOptionValue(data.academic_year, ACADEMIC_YEAR_OPTIONS, YEAR_ALIASES),
          cgpa: data.cgpa ?? '',
          annual_family_income: data.annual_family_income ?? '',
          category: matchOptionValue(data.category, CATEGORY_OPTIONS, CATEGORY_ALIASES),
          gender: matchOptionValue(data.gender, GENDER_OPTIONS, { other: 'Non-Binary' }),
          consent_external_ai: Boolean(data.consent_external_ai),
          has_profile_photo: Boolean(data.has_profile_photo),
          profile_completion: data.profile_completion || 0,
        })
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load profile.'))
      } finally {
        setLoading(false)
      }
    }
    loadProfile()
  }, [])

  const availableDistricts = useMemo(() => {
    if (!form?.state) {
      return Object.values(STATE_DISTRICTS).flat().sort()
    }
    return STATE_DISTRICTS[form.state] || []
  }, [form?.state])

  const availableCourses = useMemo(
    () => getCoursesForEducationLevel(form?.education_level),
    [form?.education_level]
  )

  const handleEducationLevelChange = (e) => {
    const nextLevel = e.target.value
    const nextCourses = getCoursesForEducationLevel(nextLevel)
    setForm((prev) => ({
      ...prev,
      education_level: nextLevel,
      course: nextLevel && !nextCourses.includes(prev.course) ? '' : prev.course,
    }))
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.education_level
      if (!nextLevel || nextCourses.includes(form?.course)) delete next.course
      return next
    })
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const handleStateChange = (e) => {
    const nextState = e.target.value
    const nextDistricts = STATE_DISTRICTS[nextState] || []
    setForm((prev) => ({
      ...prev,
      state: nextState,
      city: nextDistricts.includes(prev.city) ? prev.city : '',
    }))
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.state
      if (nextDistricts.includes(form?.city)) delete next.city
      return next
    })
  }

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoUploading(true)
    setError('')
    setSuccess('')
    try {
      const updated = await studentService.uploadProfilePhoto(file)
      setForm((prev) => ({ ...prev, has_profile_photo: Boolean(updated.has_profile_photo) }))
      await refreshUser()
      const msg = 'Profile & application passport photo uploaded successfully!'
      setSuccess(msg)
      showToast({ type: 'success', celebrate: true, title: 'Profile Photo Saved!', message: msg })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to upload profile photo.')
      setError(msg)
      showToast({ type: 'error', title: 'Photo Upload Failed', message: msg })
    } finally {
      setPhotoUploading(false)
      e.target.value = ''
    }
  }

  const handleDeletePhoto = async () => {
    setPhotoUploading(true)
    setError('')
    setSuccess('')
    try {
      await studentService.deleteProfilePhoto()
      setForm((prev) => ({ ...prev, has_profile_photo: false }))
      await refreshUser()
      showToast({ type: 'info', title: 'Photo Removed', message: 'Your profile photo was removed.' })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to remove profile photo.')
      setError(msg)
      showToast({ type: 'error', title: 'Remove Failed', message: msg })
    } finally {
      setPhotoUploading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    const nextFieldErrors = {}
    for (const [key, label] of MANDATORY_PROFILE_FIELDS) {
      const val = form[key]
      if (val === null || val === undefined || String(val).trim() === '') {
        nextFieldErrors[key] = `${label} is required.`
      }
    }
    if (!nextFieldErrors.phone && String(form.phone).trim().length < 7) {
      nextFieldErrors.phone = 'Enter a valid phone number (at least 7 digits).'
    }
    if (!nextFieldErrors.cgpa) {
      const cgpaNum = Number(form.cgpa)
      if (Number.isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
        nextFieldErrors.cgpa = 'CGPA must be between 0 and 10.'
      }
    }
    if (!nextFieldErrors.annual_family_income) {
      const incNum = Number(form.annual_family_income)
      if (Number.isNaN(incNum) || incNum < 0) {
        nextFieldErrors.annual_family_income = 'Annual family income must be 0 or greater.'
      }
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      const missingLabels = MANDATORY_PROFILE_FIELDS.filter(([k]) => nextFieldErrors[k]).map(([, l]) => l)
      const msg = `All profile fields are mandatory. Please complete: ${missingLabels.join(', ')}.`
      setError(msg)
      showToast({ type: 'error', title: 'Incomplete Profile', message: msg })
      return
    }

    setFieldErrors({})
    setSaving(true)
    try {
      const payload = {
        full_name: String(form.full_name).trim(),
        phone: String(form.phone).trim(),
        date_of_birth: form.date_of_birth,
        state: form.state,
        city: form.city,
        education_level: form.education_level,
        course: form.course,
        branch: form.branch,
        institution: String(form.institution).trim(),
        academic_year: form.academic_year,
        cgpa: Number(form.cgpa),
        annual_family_income: Number(form.annual_family_income),
        category: form.category,
        gender: form.gender,
        consent_external_ai: Boolean(form.consent_external_ai),
        require_all: true,
      }
      const updated = await studentService.updateProfile(payload)
      setForm((prev) => ({ ...prev, profile_completion: updated.profile_completion }))
      await refreshUser()
      const msg = `Profile saved successfully! Completion: ${updated.profile_completion}%`
      setSuccess(msg)
      showToast({ type: 'success', celebrate: true, title: 'Profile Saved!', message: msg })
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to update profile.')
      setError(msg)
      showToast({ type: 'error', title: 'Save Failed', message: msg })
    } finally {
      setSaving(false)
    }
  }

  if (loading || !form) return <LoadingSpinner label="Loading your academic profile..." />

  return (
    <div className="max-w-5xl space-y-6 animate-fade-in">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary flex items-center justify-center border border-primary/10">
            <UserCircle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-primary">My Student Profile</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              All fields marked with <span className="text-red-500 font-bold">*</span> are mandatory for accurate scholarship eligibility rules.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Profile Readiness
            </p>
            <p className="text-sm font-bold text-secondary">{form.profile_completion}% Complete</p>
          </div>
          <div className="w-28 h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-secondary to-primary transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, form.profile_completion))}%` }}
            />
          </div>
        </div>
      </div>

      {error && <Alert type="error" message={error} />}
      {success && <Alert type="success" message={success} />}

      {/* Profile & Application Passport Photo Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <StudentAvatar name={form.full_name} photoUrl={profilePhotoUrl} size="xl" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary">Profile &amp; Application Photo</h2>
            <p className="text-xs text-ink-muted max-w-md">
              Upload a JPG or PNG passport-size photo. It appears across your dashboard and is ready to download during scholarship portal applications.
            </p>
            <span
              className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                form.has_profile_photo || profilePhotoUrl
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {form.has_profile_photo || profilePhotoUrl
                ? 'Photo Uploaded & Application-Ready'
                : 'No Photo Uploaded Yet'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-700 cursor-pointer shadow-sm transition-all">
            <Camera className="w-4 h-4" />
            <span>
              {photoUploading
                ? 'Uploading...'
                : form.has_profile_photo || profilePhotoUrl
                ? 'Change Photo'
                : 'Upload Photo'}
            </span>
            <input
              type="file"
              aria-label="Upload profile photo"
              accept=".jpg,.jpeg,.png"
              disabled={photoUploading}
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
          {(form.has_profile_photo || profilePhotoUrl) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={photoUploading}
              onClick={handleDeletePhoto}
            >
              <Trash2 className="w-3.5 h-3.5 text-danger" />
              <span>Remove</span>
            </Button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <UserCircle className="w-4 h-4 text-secondary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
              Personal &amp; Category Details
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <FormInput
              label="Full Name"
              name="full_name"
              required
              error={fieldErrors.full_name}
              value={form.full_name}
              onChange={(e) => updateField('full_name', e.target.value)}
            />
            <FormInput
              label="Phone Number"
              name="phone"
              required
              error={fieldErrors.phone}
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
            />
            <FormInput
              label="Date of Birth"
              name="date_of_birth"
              type="date"
              required
              error={fieldErrors.date_of_birth}
              value={form.date_of_birth}
              onChange={(e) => updateField('date_of_birth', e.target.value)}
            />
            <SelectField
              id="gender"
              label="Gender"
              required
              error={fieldErrors.gender}
              value={form.gender}
              onChange={(e) => updateField('gender', e.target.value)}
              options={GENDER_OPTIONS}
              placeholder="Select Gender"
            />
            <SelectField
              id="category"
              label="Category"
              required
              error={fieldErrors.category}
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              options={CATEGORY_OPTIONS}
              placeholder="Select Category"
            />
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <MapPin className="w-4 h-4 text-secondary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
              Domicile &amp; Location
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <SelectField
              id="state"
              label="State / Union Territory"
              required
              error={fieldErrors.state}
              value={form.state}
              onChange={handleStateChange}
              options={INDIAN_STATES}
              placeholder="Select State"
              helper="Selecting a state loads its official districts automatically."
            />
            <SelectField
              id="city"
              label="District / City"
              required
              error={fieldErrors.city}
              value={form.city}
              onChange={(e) => updateField('city', e.target.value)}
              options={availableDistricts}
              placeholder={form.state ? `Select District in ${form.state}` : 'Select District / City'}
            />
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <GraduationCap className="w-4 h-4 text-secondary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
              Academic &amp; Financial Profile
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <SelectField
              id="education_level"
              label="Education Level"
              required
              error={fieldErrors.education_level}
              value={form.education_level}
              onChange={handleEducationLevelChange}
              options={EDUCATION_LEVEL_OPTIONS}
              placeholder="Select Education Level"
              helper="Selecting an education level loads its matching courses automatically."
            />
            <SelectField
              id="course"
              label="Course / Degree"
              required
              error={fieldErrors.course}
              value={form.course}
              onChange={(e) => updateField('course', e.target.value)}
              options={availableCourses}
              groups={!form.education_level ? COURSE_GROUPS : null}
              placeholder={form.education_level ? `Select ${form.education_level} Course` : 'Select Course / Degree'}
            />
            <SelectField
              id="branch"
              label="Branch / Specialization"
              required
              error={fieldErrors.branch}
              value={form.branch}
              onChange={(e) => updateField('branch', e.target.value)}
              options={BRANCH_OPTIONS}
              placeholder="Select Specialization"
            />
            <FormInput
              label="Institution Name"
              name="institution"
              required
              error={fieldErrors.institution}
              placeholder="e.g., Kamala Institute of Technology and Science"
              value={form.institution}
              onChange={(e) => updateField('institution', e.target.value)}
            />
            <SelectField
              id="academic_year"
              label="Academic Year"
              required
              error={fieldErrors.academic_year}
              value={form.academic_year}
              onChange={(e) => updateField('academic_year', e.target.value)}
              options={ACADEMIC_YEAR_OPTIONS}
              placeholder="Select Academic Year"
            />
            <FormInput
              label="CGPA (Out of 10)"
              name="cgpa"
              type="number"
              step="0.01"
              min="0"
              max="10"
              required
              error={fieldErrors.cgpa}
              placeholder="e.g., 8.5"
              value={form.cgpa}
              onChange={(e) => updateField('cgpa', e.target.value)}
            />
            <FormInput
              label="Annual Family Income (INR)"
              name="annual_family_income"
              type="number"
              min="0"
              required
              error={fieldErrors.annual_family_income}
              placeholder="e.g., 120000"
              value={form.annual_family_income}
              onChange={(e) => updateField('annual_family_income', e.target.value)}
            />
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <Briefcase className="w-4 h-4 text-secondary" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-primary">
              Privacy &amp; AI Assistance Preferences
            </h2>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl bg-surface border border-slate-200 text-xs text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={form.consent_external_ai}
              onChange={(e) => setForm({ ...form, consent_external_ai: e.target.checked })}
              className="mt-0.5 rounded border-slate-300 text-secondary focus:ring-secondary"
            />
            <span className="leading-relaxed">
              <strong className="text-primary inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
                Optional External AI Consent:
              </strong>{' '}
              Allow non-sensitive structured eligibility summaries to be enhanced via configured Gemini AI. Sensitive documents are processed locally via PyMuPDF/Tesseract OCR and are never transmitted externally without explicit consent.
            </span>
          </label>

          <div className="flex justify-end pt-1">
            <Button type="submit" variant="primary" size="lg" disabled={saving}>
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving Profile...' : 'Save Profile'}</span>
            </Button>
          </div>
        </section>
      </form>
    </div>
  )
}
