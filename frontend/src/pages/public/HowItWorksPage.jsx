import {
  UserPlus,
  UserCircle,
  Search,
  Building2,
  ShieldCheck,
  CheckSquare,
  Sparkles,
  ListChecks,
  ClipboardCheck,
  Bot,
  ArrowRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../../components/common/Button'
import { useAuth } from '../../hooks/useAuth'

const JOURNEY_STEPS = [
  { icon: UserPlus, title: '1. Sign Up with Email OTP', desc: 'Create your student account and verify your email with a 6-digit OTP.' },
  { icon: UserCircle, title: '2. Fill Your Profile', desc: 'Add your course, year, grades/CGPA, family income, and state.' },
  { icon: Search, title: '3. Search Scholarships', desc: 'Filter scholarships by education level, state, category, and deadline.' },
  { icon: Building2, title: '4. Check the Source', desc: 'See the provider, where the scholarship was taken from, and the apply URL.' },
  { icon: CheckSquare, title: '5. Check Eligibility', desc: 'See immediately whether you are Eligible, Potentially Eligible, or Not Eligible.' },
  { icon: Sparkles, title: '6. View Top Matches', desc: 'Get personalized recommendations ranked by fit and closing dates.' },
  { icon: ListChecks, title: '7. Prepare Documents', desc: 'View required documents and upload marks memos or certificates to check readiness.' },
  { icon: ShieldCheck, title: '8. Apply on Official Portal', desc: 'Open the official application URL directly and submit your form safely.' },
  { icon: ClipboardCheck, title: '9. Track & Get Alerts', desc: 'Update your application status and receive reminders before deadlines.' },
]

export default function HowItWorksPage() {
  const { isAuthenticated } = useAuth()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12 animate-fade-in">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">Step by Step</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary mb-4">
          How It Works
        </h1>
        <p className="text-base text-ink-muted leading-relaxed">
          Go from creating your profile to applying on official scholarship portals in a few clear steps.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {JOURNEY_STEPS.map((step) => {
          const Icon = step.icon
          return (
            <div
              key={step.title}
              className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between"
            >
              <div>
                <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-primary mb-2">{step.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{step.desc}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="bg-primary text-white rounded-3xl p-8 sm:p-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-secondary flex items-center justify-center">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">How the AI Assistant Helps You</h2>
            <p className="text-xs text-blue-200">Ask questions naturally and get clear answers</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
          <div className="bg-white/10 border border-white/15 rounded-2xl p-5">
            <h3 className="font-bold text-base mb-2">Finds Matching Grants</h3>
            <p className="text-xs text-blue-100 leading-relaxed">
              Understands your degree, state, and interests to surface relevant verified scholarships.
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-2xl p-5">
            <h3 className="font-bold text-base mb-2">Explains Eligibility</h3>
            <p className="text-xs text-blue-100 leading-relaxed">
              Shows which criteria you meet, what does not match, and which profile details are missing.
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-2xl p-5">
            <h3 className="font-bold text-base mb-2">Prepares Checklists</h3>
            <p className="text-xs text-blue-100 leading-relaxed">
              Lists the exact documents needed and gives step-by-step instructions to apply.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-4">
          <Link to="/register">
            <Button variant="secondary" size="lg">
              <span>Create Student Account</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link to={isAuthenticated ? '/scholarships' : '/login'}>
            <Button variant="outline" size="lg" className="bg-white/10 border-white/30 text-white hover:bg-white/20">
              <span>{isAuthenticated ? 'Browse Scholarships' : 'Sign In to Browse'}</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
