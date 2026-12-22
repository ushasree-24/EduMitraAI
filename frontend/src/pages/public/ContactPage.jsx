import { useState } from 'react'
import { Mail, Send, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { scholarshipService } from '../../services/scholarshipService'
import { extractErrorMessage } from '../../services/api'
import FormInput from '../../components/forms/FormInput'
import Button from '../../components/common/Button'
import Alert from '../../components/common/Alert'

const FAQS = [
  {
    q: 'What is the Scholarship Eligibility Discovery Agent?',
    a: 'It is an intelligent, verified-scholarship-only platform that helps students discover genuine scholarship opportunities, evaluate eligibility transparently, and prepare applications with confidence.',
  },
  {
    q: 'How are scholarships verified?',
    a: 'Every provider and scholarship undergoes source checking and explicit administrative approval supported by verification evidence before becoming visible to students.',
  },
  {
    q: 'How does eligibility checking work?',
    a: 'Your profile details (course, grades, family income, state, and category) are matched automatically against each verified scholarship’s requirements with clear explanations.',
  },
  {
    q: 'Who can register?',
    a: 'Any student pursuing secondary, diploma, undergraduate, postgraduate, or research education can register for a student account.',
  },
  {
    q: 'Is registration free?',
    a: 'Yes. Student registration, scholarship discovery, and eligibility assistance are completely free for students.',
  },
  {
    q: 'How do I apply for a scholarship?',
    a: 'Open any verified scholarship card to review its eligibility summary, deadline, and official source URL, then apply directly through the official verified portal.',
  },
  {
    q: 'Can I report a suspicious scholarship?',
    a: 'Yes. Use the contact form on this page with the subject "Suspicious Scholarship Report" and include the URL or provider name for administrative review.',
  },
]

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [openFaq, setOpenFaq] = useState(0)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      await scholarshipService.submitContact(form)
      setSuccess('Thank you! Your message has been recorded in our database for review.')
      setForm({ name: '', email: '', subject: '', message: '' })
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit your message.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 animate-fade-in">
      <div className="max-w-2xl mb-10">
        <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">Support & FAQ</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary mb-3">Contact Us & Answers</h1>
        <p className="text-base text-ink-muted">
          Have a question about scholarship verification, student registration, or want to report a
          suspicious listing? Reach out below.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Contact Form */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-card p-7">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-primary">Send a Message</h2>
              <p className="text-xs text-ink-subtle">Stored securely for administrative review</p>
            </div>
          </div>

          {error && <Alert type="error" message={error} className="mb-4" />}
          {success && <Alert type="success" message={success} className="mb-4" />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput
              label="Full Name"
              name="name"
              required
              placeholder="Enter your name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <FormInput
              label="Email Address"
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FormInput
              label="Subject"
              name="subject"
              required
              placeholder="e.g., Verification Query or Report Listing"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
            <div className="space-y-1.5">
              <label htmlFor="message" className="block text-sm font-semibold text-primary">
                Message <span className="text-red-500">*</span>
              </label>
              <textarea
                id="message"
                rows={4}
                required
                minLength={10}
                placeholder="Write your question or details here..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:border-secondary focus:ring-secondary/20"
              />
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
              <Send className="w-4 h-4" />
              <span>{loading ? 'Submitting...' : 'Submit Message'}</span>
            </Button>
          </form>
        </div>

        {/* FAQ Accordion */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2.5 mb-2">
            <HelpCircle className="w-5 h-5 text-secondary" />
            <h2 className="text-xl font-bold text-primary">Frequently Asked Questions</h2>
          </div>

          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx
            return (
              <div
                key={faq.q}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left gap-4 hover:bg-slate-50"
                >
                  <span className="text-sm font-bold text-primary">{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-secondary shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ink-subtle shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-ink-muted leading-relaxed border-t border-slate-100 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
