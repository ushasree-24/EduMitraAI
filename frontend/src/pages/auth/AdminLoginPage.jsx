import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { authService } from '../../services/authService'
import { extractErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'
import FormInput from '../../components/forms/FormInput'
import PasswordInput from '../../components/forms/PasswordInput'
import Button from '../../components/common/Button'
import Alert from '../../components/common/Alert'
import Modal from '../../components/common/Modal'
import AuthSplitShell from '../../components/auth/AuthSplitShell'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const { loginWithToken } = useAuth()

  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const tokenResp = await authService.loginAdmin({
        email: form.email.trim(),
        password: form.password,
      })
      loginWithToken(tokenResp)
      navigate('/admin/dashboard', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid administrator credentials.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitShell badge="Administrative Verification Console">
      <div className="w-full max-w-md bg-white/55 backdrop-blur-md rounded-3xl shadow-2xl p-8 border border-slate-200/80">
        <div className="text-center mb-7">
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-primary-50 text-primary mb-2">
            Restricted Access
          </span>
          <h1 className="text-2xl font-extrabold text-primary">Administrator Login</h1>
          <p className="text-sm text-ink-muted mt-1">
            Authorised personnel only. Public registration is disabled for admin accounts.
          </p>
        </div>

        {error && <Alert type="error" message={error} className="mb-4" />}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <FormInput
            label="Admin Email"
            name="email"
            type="email"
            required
            placeholder="admin@scholarshipagent.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <PasswordInput
            label="Password"
            name="password"
            required
            placeholder="Enter administrator password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />

          <div className="flex justify-end text-xs">
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="font-semibold text-secondary hover:underline"
            >
              Forgot Password?
            </button>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
            <Lock className="w-4 h-4" />
            <span>{loading ? 'Authenticating...' : 'Sign In to Admin Console'}</span>
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 text-center text-xs text-ink-muted">
          <Link to="/" className="font-semibold text-secondary hover:underline">
            ← Return to Public Homepage
          </Link>
        </div>
      </div>

      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Admin Credential Recovery"
      >
        <p className="text-sm text-ink-muted leading-relaxed mb-4">
          Administrator credentials are managed via controlled backend configuration (`backend/scripts/seed_admin.py`)
          and environment variables. Contact your system maintainer to rotate an admin password.
        </p>
        <div className="flex justify-end">
          <Button onClick={() => setForgotOpen(false)}>Close</Button>
        </div>
      </Modal>
    </AuthSplitShell>
  )
}
