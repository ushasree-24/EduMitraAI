import { useEffect, useState } from 'react'
import { Plus, ShieldCheck } from 'lucide-react'
import { adminService } from '../../services/adminService'
import { extractErrorMessage } from '../../services/api'
import StatusBadge from '../../components/common/StatusBadge'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import FormInput from '../../components/forms/FormInput'

export default function AdminProvidersPage({ pageTitle = 'Provider Management' }) {
  const [providers, setProviders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newProvider, setNewProvider] = useState({
    provider_name: '',
    provider_type: 'Government',
    official_website: '',
    registration_number: '',
  })

  const [verifyTarget, setVerifyTarget] = useState(null)
  const [verifyForm, setVerifyForm] = useState({
    verification_method: 'Official Domain & Registration Check',
    evidence_url: '',
    verification_result: 'VERIFIED',
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  const loadProviders = async () => {
    setLoading(true)
    try {
      const data = await adminService.listProviders()
      setProviders(data)
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load providers.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProviders()
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setModalError('')
    setSaving(true)
    try {
      await adminService.createProvider(newProvider)
      setFeedback(`Added provider "${newProvider.provider_name}" in PENDING state.`)
      setNewProvider({
        provider_name: '',
        provider_type: 'Government',
        official_website: '',
        registration_number: '',
      })
      setCreateOpen(false)
      await loadProviders()
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Unable to create provider.'))
    } finally {
      setSaving(false)
    }
  }

  const handleVerify = async (e) => {
    e.preventDefault()
    if (!verifyTarget) return
    setModalError('')
    setSaving(true)
    try {
      await adminService.verifyProvider(verifyTarget.id, verifyForm)
      setFeedback(
        `Updated "${verifyTarget.provider_name}" verification status to ${verifyForm.verification_result}.`
      )
      setVerifyTarget(null)
      await loadProviders()
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Failed to verify provider.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading providers..." />

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">{pageTitle}</h1>
          <p className="text-xs text-ink-muted mt-1">
            Providers must be verified before any associated scholarship can be approved.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setModalError('')
            setCreateOpen(true)
          }}
        >
          <Plus className="w-4 h-4" />
          <span>Add Provider</span>
        </Button>
      </div>

      {error && <Alert type="error" message={error} />}
      {feedback && <Alert type="success" message={feedback} onClose={() => setFeedback('')} />}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-bold uppercase text-ink-subtle border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Provider Name</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Registration #</th>
                <th className="px-6 py-3.5">Website</th>
                <th className="px-6 py-3.5">Verification Status</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {providers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-ink-muted">
                    No providers registered yet.
                  </td>
                </tr>
              ) : (
                providers.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-bold text-primary">{p.provider_name}</td>
                    <td className="px-6 py-4 text-xs text-ink-muted">{p.provider_type}</td>
                    <td className="px-6 py-4 text-xs text-ink-muted">{p.registration_number || '—'}</td>
                    <td className="px-6 py-4 text-xs">
                      {p.official_website ? (
                        <a
                          href={p.official_website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-secondary hover:underline"
                        >
                          {p.official_website}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={p.verification_status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setModalError('')
                          setVerifyForm({
                            verification_method: 'Official Domain & Registration Check',
                            evidence_url: p.official_website || '',
                            verification_result: 'VERIFIED',
                            notes: '',
                          })
                          setVerifyTarget(p)
                        }}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
                        <span>Verify Provider</span>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Provider Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Register Scholarship Provider">
        <form onSubmit={handleCreate} className="space-y-4">
          {modalError && <Alert type="error" message={modalError} />}
          <FormInput
            label="Provider Name"
            name="provider_name"
            required
            value={newProvider.provider_name}
            onChange={(e) => setNewProvider({ ...newProvider, provider_name: e.target.value })}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-primary">Provider Type *</label>
            <select
              value={newProvider.provider_type}
              onChange={(e) => setNewProvider({ ...newProvider, provider_type: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="Government">Government</option>
              <option value="University">University</option>
              <option value="Institutional">Institutional</option>
              <option value="Private">Private</option>
              <option value="Trust / Foundation">Trust / Foundation</option>
            </select>
          </div>
          <FormInput
            label="Official Website"
            name="official_website"
            placeholder="https://..."
            value={newProvider.official_website}
            onChange={(e) => setNewProvider({ ...newProvider, official_website: e.target.value })}
          />
          <FormInput
            label="Registration / Authorisation Number"
            name="registration_number"
            value={newProvider.registration_number}
            onChange={(e) => setNewProvider({ ...newProvider, registration_number: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Create Provider'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Verify Provider Modal */}
      <Modal
        isOpen={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title={`Verify Provider: ${verifyTarget?.provider_name || ''}`}
      >
        <form onSubmit={handleVerify} className="space-y-4">
          {modalError && <Alert type="error" message={modalError} />}
          <FormInput
            label="Verification Method"
            name="verification_method"
            required
            value={verifyForm.verification_method}
            onChange={(e) => setVerifyForm({ ...verifyForm, verification_method: e.target.value })}
          />
          <FormInput
            label="Evidence URL"
            name="evidence_url"
            value={verifyForm.evidence_url}
            onChange={(e) => setVerifyForm({ ...verifyForm, evidence_url: e.target.value })}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-primary">Verification Decision</label>
            <select
              value={verifyForm.verification_result}
              onChange={(e) => setVerifyForm({ ...verifyForm, verification_result: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="VERIFIED">VERIFIED</option>
              <option value="INFO_REQUESTED">INFO_REQUESTED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
          <FormInput
            label="Review Notes"
            name="notes"
            value={verifyForm.notes}
            onChange={(e) => setVerifyForm({ ...verifyForm, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVerifyTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Verification'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
