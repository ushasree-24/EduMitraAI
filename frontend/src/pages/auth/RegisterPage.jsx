import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus, ShieldCheck, MailCheck, ArrowLeft, RefreshCw } from 'lucide-react'
import { authService } from '../../services/authService'
import { extractErrorMessage } from '../../services/api'
import FormInput from '../../components/forms/FormInput'
import PasswordInput from '../../components/forms/PasswordInput'
import Button from '../../components/common/Button'
import Alert from '../../components/common/Alert'
import AuthSplitShell from '../../components/auth/AuthSplitShell'

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/

export default function RegisterPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState('DETAILS') // DETAILS | OTP
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    agree_to_terms: false,
  })
  const [otpCode, setOtpCode] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [infoMessage, setInfoMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  const validate = () => {
    const next = {}
    if (form.full_name.trim().length < 2) next.full_name = 'Enter your full name (min 2 characters).'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
    if (form.phone.replace(/[\s+\-()]/g, '').length < 7) next.phone = 'Enter a valid phone number.'
    if (!STRONG_PASSWORD_REGEX.test(form.password)) {
      next.password = 'Use 8+ chars with uppercase, lowercase, number, and special character.'
    }
    if (form.password !== form.confirm_password) {
      next.confirm_password = 'Passwords do not match.'
    }
    if (!form.agree_to_terms) {
      next.agree_to_terms = 'You must agree to the Terms and Privacy Policy.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleRequestOtp = async (e) => {
    e?.preventDefault()
    setServerError('')
    setInfoMessage('')
    if (!validate()) return

    setLoading(true)
    try {
      const res = await authService.requestRegistrationOtp({
        email: form.email.trim(),
        full_name: form.full_name.trim(),
      })
      setStep('OTP')
      setResendCooldown(45)
      setInfoMessage(res.message || `A 6-digit OTP has been sent to ${form.email.trim()}.`)
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to send verification OTP.'))
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyAndRegister = async (e) => {
    e.preventDefault()
    setServerError('')
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setServerError('Please enter the 6-digit verification OTP sent to your email.')
      return
    }

    setLoading(true)
    try {
      await authService.registerStudent({
        ...form,
        otp_code: otpCode.trim(),
      })
      navigate('/login', {
        state: {
          registeredEmail: form.email,
          successMessage: 'Email verified and account created! Please sign in to access your Student Dashboard.',
        },
      })
    } catch (err) {
      setServerError(extractErrorMessage(err, 'OTP verification or registration failed.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplitShell badge="Student Registration">
      <div className="w-full max-w-lg bg-white/55 backdrop-blur-md rounded-3xl border border-slate-200/80 shadow-soft p-8">
        <div className="text-center mb-7">
          <h1 className="text-2xl font-extrabold text-primary">
            {step === 'OTP' ? 'Verify Your Email Address' : 'Create Student Account'}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            {step === 'OTP'
              ? `Enter the 6-digit OTP sent to ${form.email}`
              : 'Register with email OTP verification to access verified scholarships and AI eligibility checks.'}
          </p>
        </div>

        {infoMessage && <Alert type="success" message={infoMessage} className="mb-5" />}
        {serverError && <Alert type="error" message={serverError} className="mb-5" />}

        {step === 'DETAILS' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <FormInput
              label="Full Name"
              name="full_name"
              required
              placeholder="e.g., Moluguri Ushasree"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              error={errors.full_name}
            />

            <FormInput
              label="Email Address"
              name="email"
              type="email"
              required
              placeholder="student@university.edu"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              error={errors.email}
            />

            <FormInput
              label="Phone Number"
              name="phone"
              required
              placeholder="+91 9876543210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              error={errors.phone}
            />

            <PasswordInput
              label="Password"
              name="password"
              required
              placeholder="Create a strong password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              helpText="Minimum 8 characters with uppercase, lowercase, number, and symbol."
              error={errors.password}
            />

            <PasswordInput
              label="Confirm Password"
              name="confirm_password"
              required
              placeholder="Re-enter your password"
              value={form.confirm_password}
              onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
              error={errors.confirm_password}
            />

            <div>
              <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.agree_to_terms}
                  onChange={(e) => setForm({ ...form, agree_to_terms: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-secondary focus:ring-secondary"
                />
                <span>
                  I agree to the{' '}
                  <Link to="/terms" className="text-secondary font-semibold hover:underline">
                    Terms &amp; Conditions
                  </Link>{' '}
                  and{' '}
                  <Link to="/privacy" className="text-secondary font-semibold hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.agree_to_terms && (
                <p className="text-xs text-red-600 font-medium mt-1">{errors.agree_to_terms}</p>
              )}
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
              <MailCheck className="w-4 h-4" />
              <span>{loading ? 'Sending Verification OTP...' : 'Send Verification OTP'}</span>
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndRegister} className="space-y-5">
            <FormInput
              label="6-Digit Email OTP"
              name="otp_code"
              required
              maxLength={6}
              inputMode="numeric"
              placeholder="Enter 6-digit OTP"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'Verifying OTP & Creating Account...' : 'Verify OTP & Create Account'}</span>
            </Button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep('DETAILS')
                  setOtpCode('')
                  setServerError('')
                }}
                className="inline-flex items-center gap-1 font-semibold text-ink-muted hover:text-primary"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit Details</span>
              </button>

              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleRequestOtp}
                className="inline-flex items-center gap-1 font-semibold text-secondary hover:underline disabled:text-ink-subtle disabled:no-underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{resendCooldown > 0 ? `Resend OTP (${resendCooldown}s)` : 'Resend OTP'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            Already registered?{' '}
            <Link to="/login" className="font-bold text-secondary hover:underline">
              Student Login
            </Link>
          </span>
          <span className="inline-flex items-center gap-1 text-success font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> OTP Verified • STUDENT
          </span>
        </div>
      </div>
    </AuthSplitShell>
  )
}
