import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { studentService } from '../../services/studentService'
import { useToast } from '../../context/ToastContext'
import Alert from '../../components/common/Alert'
import ThemeModeSelector from '../../components/common/ThemeModeSelector'

export function StudentSettingsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [consent, setConsent] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')

  useEffect(() => {
    studentService
      .getProfile()
      .then((p) => setConsent(Boolean(p.consent_external_ai)))
      .catch(() => {})
  }, [])

  const toggleConsent = async (checked) => {
    setConsent(checked)
    setSavedMsg('')
    try {
      await studentService.updateProfile({ consent_external_ai: checked })
      setSavedMsg('Privacy preference updated.')
      showToast({
        type: 'success',
        title: 'Settings Saved',
        message: 'External AI consent preference updated.',
      })
    } catch {
      // Ignore transient error
    }
  }

  return (
    <div className="max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-card p-7 space-y-5 animate-fade-in">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-6 h-6 text-secondary" />
        <h1 className="text-2xl font-extrabold text-primary">Account &amp; Privacy Settings</h1>
      </div>

      {savedMsg && <Alert type="success" message={savedMsg} />}

      <div className="space-y-2 text-sm text-ink-muted border-t border-slate-100 pt-4">
        <p><strong className="text-primary">Account Name:</strong> {user?.full_name}</p>
        <p><strong className="text-primary">Email:</strong> {user?.email}</p>
        <p><strong className="text-primary">Assigned Role:</strong> {user?.role}</p>
        <p><strong className="text-primary">Account Status:</strong> {user?.is_active ? 'Active' : 'Inactive'}</p>
      </div>

      <label className="flex items-start gap-3 p-4 rounded-xl bg-surface border border-slate-200 text-xs text-ink-muted cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => toggleConsent(e.target.checked)}
          className="mt-0.5 rounded border-slate-300 text-secondary"
        />
        <span>
          <strong className="text-primary">External AI Processing Consent:</strong> Allow non-sensitive
          eligibility explanations to use configured Gemini API models. Uploaded sensitive documents
          are never sent externally without explicit consent.
        </span>
      </label>

      <div className="border-t border-slate-100 pt-5">
        <ThemeModeSelector />
      </div>
    </div>
  )
}
