import { useEffect, useState } from 'react'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import StudentAvatar from '../../components/common/StudentAvatar'
import { formatDate } from '../../utils/formatters'

function AdminStudentAvatar({ student }) {
  const [photoUrl, setPhotoUrl] = useState('')

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!student?.has_profile_photo) {
      setPhotoUrl('')
      return undefined
    }
    adminService
      .fetchStudentPhotoBlob(student.id)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setPhotoUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [student?.id, student?.has_profile_photo])

  return <StudentAvatar name={student?.full_name} photoUrl={photoUrl} size="md" />
}

export default function AdminStudentsPage({ pageTitle = 'Student Management' }) {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const loadStudents = async () => {
    setLoading(true)
    try {
      const data = await adminService.listStudents()
      setStudents(data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load students.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStudents()
  }, [])

  const handleToggle = async (student) => {
    try {
      const updated = await adminService.toggleStudentActive(student.id)
      setFeedback(`Student ${updated.email} is now ${updated.is_active ? 'Active' : 'Inactive'}.`)
      await loadStudents()
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update student status.'))
    }
  }

  if (loading) return <LoadingSpinner label="Loading registered students..." />

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">{pageTitle}</h1>
        <p className="text-xs text-ink-muted mt-1">
          View registered student accounts, profile completion, and account status.
        </p>
      </div>

      {error && <Alert type="error" message={error} />}
      {feedback && <Alert type="success" message={feedback} onClose={() => setFeedback('')} />}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Student</th>
                <th className="px-6 py-3.5">Phone</th>
                <th className="px-6 py-3.5">Education / State</th>
                <th className="px-6 py-3.5">Profile</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Joined</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-ink-muted">
                    No registered students yet.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <AdminStudentAvatar student={s} />
                        <div>
                          <p className="font-bold text-primary">{s.full_name}</p>
                          <p className="text-xs text-ink-subtle">{s.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-ink-muted">{s.phone || '—'}</td>
                    <td className="px-6 py-4 text-xs text-ink-muted">
                      {s.education_level || 'Not set'} {s.state ? `• ${s.state}` : ''}
                    </td>
                    <td className="px-6 py-4 text-xs font-bold text-secondary">
                      {s.profile_completion}%
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          s.is_active ? 'bg-success-50 text-success' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {s.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-ink-muted">{formatDate(s.created_at)}</td>
                    <td className="px-6 py-4 text-right">
                      <Button
                        size="sm"
                        variant={s.is_active ? 'outline' : 'success'}
                        onClick={() => handleToggle(s)}
                      >
                        {s.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
