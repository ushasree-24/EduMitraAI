import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, KeyRound, MailCheck, RefreshCw } from 'lucide-react'
import { authService } from '../../services/authService'
import { extractErrorMessage } from '../../services/api'
import { useAuth } from '../../hooks/useAuth'
import FormInput from '../../components/forms/FormInput'
import PasswordInput from '../../components/forms/PasswordInput'
import Button from '../../components/common/Button'
import Alert from '../../components/common/Alert'
import Modal from '../../components/common/Modal'
import AuthSplitShell from '../../components/auth/AuthSplitShell'

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/

export default function StudentLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { loginWithToken } = useAuth()

  const [form, setForm] = useState({
    email: location.state?.registeredEmail || '',
    password: '',
    remember_me: false,
  })
  const [error, setError] = useState('')
  const [successBanner, setSuccessBanner] = useState(location.state?.successMessage || '')
  const [loading, setLoading] = useState(false)

  // Forgot Password Modal State
  const [forgotOpen, setForgotOpen] = useState(false)
  const [resetStep, setResetStep] = useState('EMAIL') // EMAIL | OTP_RESET
  const [resetEmail, setResetEmail] = useState('')
  const [resetOtp, setResetOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetInfo, setResetInfo] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const tokenResp = await authService.loginStudent(form)
      loginWithToken(tokenResp)
      const destination = location.state?.from?.pathname || '/student/dashboard'
      navigate(destination, { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'))
    } finally {
      setLoading(false)
    }
  }

  const openForgotModal = () => {
    setResetEmail(form.email || '')
    setResetStep('EMAIL')
    setResetOtp('')
    setNewPassword('')
    setConfirmNewPassword('')
    setResetError('')
    setResetInfo('')
    setForgotOpen(true)
  }

  const handleSendResetOtp = async (e) => {
    e?.preventDefault()
    setResetError('')
    setResetInfo('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setResetError('Enter a valid registered email address.')
      return
    }
    setResetLoading(true)
    try {
      const res = await authService.requestForgotPasswordOtp({ email: resetEmail.trim() })
      setResetStep('OTP_RESET')
      setResendCooldown(45)
      setResetInfo(res.message || 'If an account exists, a password reset OTP has been sent.')
    } catch (err) {
      setResetError(extractErrorMessage(err, 'Unable to send reset OTP.'))
    } finally {
      setResetLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setResetError('')
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setResetError('Please enter the 6-digit OTP sent to your email.')
      return
    }
    if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
      setResetError(
        'Password must be 8+ characters with uppercase, lowercase, number, and special character.'
      )
      return
    }
    if (newPassword !== confirmNewPassword) {
      setResetError('New password and confirmation do not match.')
      return
    }

    setResetLoading(true)
    try {
      const res = await authService.resetPasswordWithOtp({
        email: resetEmail.trim(),
        otp_code: resetOtp.trim(),
        new_password: newPassword,
        confirm_password: confirmNewPassword,
      })
      setForgotOpen(false)
      setForm((prev) => ({ ...prev, email: resetEmail.trim(), password: '' }))
      setSuccessBanner(res.message || 'Password reset successfully. Please sign in with your new password.')
    } catch (err) {
      setResetError(extractErrorMessage(err, 'Failed to reset password.'))
    } finally {
      setResetLoading(false)
    }
  }

  return (
    <AuthSplitShell badge="Student Portal">
      <div className="w-full max-w-md bg-white/55 backdrop-blur-md rounded-3xl border border-slate-200/80 shadow-soft p-8">
        <div className="text-center mb-7">
          <h1 className="text-2xl font-extrabold text-primary">Student Login</h1>
          <p className="text-sm text-ink-muted mt-1">
            Sign in to view verified scholarships, your profile, and AI eligibility dashboard.
          </p>
        </div>

        {successBanner && <Alert type="success" message={successBanner} className="mb-4" />}
        {error && <Alert type="error" message={error} className="mb-4" />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Email Address"
            name="email"
            type="email"
            required
            placeholder="student@university.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <PasswordInput
            label="Password"
            name="password"
            required
            placeholder="Enter your password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={form.remember_me}
                onChange={(e) => setForm({ ...form, remember_me: e.target.checked })}
                className="rounded border-slate-300 text-secondary focus:ring-secondary"
              />
              <span>Remember Me</span>
            </label>
            <button
              type="button"
              onClick={openForgotModal}
              className="font-semibold text-secondary hover:underline"
            >
              Forgot Password?
            </button>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Signing in...' : 'Login to Student Portal'}</span>
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col gap-2 text-center text-xs text-ink-muted">
          <p>
            New student?{' '}
            <Link to="/register" className="font-bold text-secondary hover:underline">
              Create a free account
            </Link>
          </p>
          <p>
            Platform Administrator?{' '}
            <Link to="/admin/login" className="font-semibold text-primary hover:underline">
              Go to Admin Login
            </Link>
          </p>
        </div>
      </div>

      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Student Password via Email OTP"
      >
        <div className="space-y-4">
          {resetInfo && <Alert type="success" message={resetInfo} />}
          {resetError && <Alert type="error" message={resetError} />}

          {resetStep === 'EMAIL' ? (
            <form onSubmit={handleSendResetOtp} className="space-y-4">
              <p className="text-xs text-ink-muted leading-relaxed">
                Enter your registered student email address. We will send a 6-digit verification OTP valid for 10 minutes.
              </p>
              <FormInput
                label="Registered Email Address"
                name="reset_email"
                type="email"
                required
                placeholder="student@university.edu"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={resetLoading}>
                  <MailCheck className="w-4 h-4" />
                  <span>{resetLoading ? 'Sending OTP...' : 'Send Reset OTP'}</span>
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <FormInput
                label="6-Digit OTP"
                name="reset_otp"
                required
                maxLength={6}
                inputMode="numeric"
                placeholder="Enter 6-digit OTP"
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <PasswordInput
                label="New Password"
                name="new_password"
                required
                placeholder="Enter new strong password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                helpText="8+ characters with uppercase, lowercase, number, and symbol."
              />
              <PasswordInput
                label="Confirm New Password"
                name="confirm_new_password"
                required
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
              />

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || resetLoading}
                  onClick={handleSendResetOtp}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline disabled:text-ink-subtle disabled:no-underline"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend OTP'}</span>
                </button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setForgotOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" disabled={resetLoading}>
                    <KeyRound className="w-4 h-4" />
                    <span>{resetLoading ? 'Resetting...' : 'Reset Password'}</span>
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </AuthSplitShell>
  )
}
