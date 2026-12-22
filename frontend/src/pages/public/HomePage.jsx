import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  UserCheck,
  Search,
  BadgeCheck,
  SlidersHorizontal,
  FileText,
  ListChecks,
  Bell,
  ArrowRight,
  ArrowDown,
  Lock,
  Bot,
  GraduationCap,
  FileSearch,
} from 'lucide-react'
import Button from '../../components/common/Button'
import { useAuth } from '../../hooks/useAuth'

const TRUST_PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: 'Verified Sources',
    desc: 'Every listing shows its official portal source and verification status.',
  },
  {
    icon: BadgeCheck,
    title: 'Trusted Providers',
    desc: 'Providers are checked before their scholarships go live.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Clear Eligibility',
    desc: 'See exact matching rules for grades, family income, course, and state.',
  },
  {
    icon: Sparkles,
    title: 'Personalized Matches',
    desc: 'Get scholarships ranked by your profile, deadlines, and ready documents.',
  },
  {
    icon: Lock,
    title: 'Private & Secure',
    desc: 'Your profile and documents stay protected with email OTP and JWT security.',
  },
]

const HOW_IT_WORKS_STEPS = [
  { step: '01', icon: UserCheck, title: 'Create Your Profile', desc: 'Sign up with email OTP and add your course, grades, income, and state.' },
  { step: '02', icon: Search, title: 'Find Scholarships', desc: 'Search verified scholarships by education level, location, and deadline.' },
  { step: '03', icon: ShieldCheck, title: 'Check the Source', desc: 'View where each scholarship comes from and its official application link.' },
  { step: '04', icon: CheckCircle2, title: 'Verify Eligibility', desc: 'See immediately if you are Eligible, Potentially Eligible, or Not Eligible.' },
  { step: '05', icon: ListChecks, title: 'Prepare & Apply', desc: 'Check required documents, follow portal steps, and track your status.' },
]

const FEATURES = [
  { icon: Search, title: 'Scholarship Search', desc: 'Browse government, university, and foundation scholarships in one place.' },
  { icon: BadgeCheck, title: 'Source & Provider Checks', desc: 'See where every scholarship was taken from and its official portal link.' },
  { icon: FileSearch, title: 'Document Requirements', desc: 'View required certificates for each scholarship before you apply.' },
  { icon: SlidersHorizontal, title: 'Eligibility Checker', desc: 'Check your grades, income, and state criteria clearly with zero guesswork.' },
  { icon: Sparkles, title: 'Smart Recommendations', desc: 'Top matches sorted by fit, award value, and upcoming closing dates.' },
  { icon: FileText, title: 'Document Upload & Scan', desc: 'Upload marks memos or certificates to check document readiness fast.' },
  { icon: ListChecks, title: 'Application Tracker', desc: 'Track progress from preparing documents to submitted and approved.' },
  { icon: Bell, title: 'Deadline Alerts', desc: 'Get timely reminders so you never miss a scholarship closing date.' },
]

const PLATFORM_HIGHLIGHTS = [
  { value: '100%', label: 'Source Transparency', sub: 'Shows portal origin & apply link' },
  { value: 'OTP', label: 'Verified Sign-Up', sub: 'Email OTP & password reset' },
  { value: 'Clear', label: 'Eligibility Tiers', sub: 'Eligible / Potential / Not Eligible' },
  { value: 'Live', label: 'Progress Tracking', sub: 'Charts for deadlines & status' },
]

export default function HomePage() {
  const { isAuthenticated } = useAuth()
  const exploreTarget = isAuthenticated ? '/scholarships' : '/login'
  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-transparent py-14 lg:py-20 border-b border-slate-200">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="flex items-center gap-3.5">
                <img
                  src="/edumitra-logo.png"
                  alt="EduMitra AI official emblem"
                  className="brand-logo-img h-14 sm:h-16 w-auto object-contain mix-blend-multiply"
                />
                <div>
                  <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary leading-none">
                    EduMitra <span className="text-teal-600">AI</span>
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-teal-700 mt-1">
                    An intelligent companion for educational funding
                  </p>
                </div>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-black tracking-tight leading-[1.08] text-primary">
                <span className="block">Smarter discovery,</span>
                <span className="block text-teal-600">verified scholarships.</span>
              </h1>

              <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-xl">
                From creating your academic profile to winning funding — EduMitra AI helps students
                discover genuine scholarships, verify eligibility, and apply with confidence.
              </p>

              <p className="text-sm text-ink-muted font-medium">
                How?{' '}
                <span className="text-teal-700 font-bold tracking-wide">
                  Verified Portals, Rule-Based Eligibility &amp; Guided Applications
                </span>
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link to={exploreTarget}>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-primary hover:bg-primary-700 text-white text-sm sm:text-base font-bold shadow-md hover:-translate-y-0.5 transition-all duration-150"
                  >
                    <span>{isAuthenticated ? 'Explore Scholarships' : 'Login to Explore Scholarships'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </Link>
                <Link to="/register">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-slate-300 bg-white/90 hover:bg-white text-primary text-sm sm:text-base font-semibold shadow-xs hover:-translate-y-0.5 transition-all duration-150"
                  >
                    <span>Get Started</span>
                  </button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-medium text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Zero Unverified Listings
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Free Student Registration
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" /> Transparent Eligibility Rules
                </span>
              </div>
            </div>

            {/* Hero Illustration: True transparent-background students applying & receiving scholarships */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-xl">
                <img
                  src="/students-scholarship-hero.png"
                  alt="University students applying for verified scholarships and receiving scholarship awards"
                  className="w-full h-auto object-contain"
                />

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/90 border border-slate-200 shadow-card px-4 py-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                      <BadgeCheck className="w-5 h-5" />
                    </div>
                    <div className="text-xs">
                      <p className="font-bold text-primary">Verified Eligibility Check</p>
                      <p className="text-ink-subtle text-[11px]">Grades, income &amp; course rules</p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/90 border border-slate-200 shadow-card px-4 py-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary flex items-center justify-center shrink-0">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div className="text-xs">
                      <p className="font-bold text-primary">Award &amp; Portal Readiness</p>
                      <p className="text-ink-subtle text-[11px]">Direct official apply links &amp; tracking</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section className="py-16 bg-transparent border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">Built on Trust</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-primary mb-3">
              Strict Verification Before Every Recommendation
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Students should never have to guess whether a scholarship portal is authentic. Our platform
              prioritizes provider verification and administrative approval at every step.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {TRUST_PRINCIPLES.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-surface/60 p-5 hover:bg-white hover:shadow-card transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-primary mb-1.5">{item.title}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 bg-transparent">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">Workflow</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-primary">How It Works in 5 Simple Steps</h2>
            </div>
            <Link
              to="/how-it-works"
              className="text-sm font-semibold text-secondary hover:text-secondary-700 inline-flex items-center gap-1"
            >
              <span>View Full Agent Architecture</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div data-testid="workflow-diagram" className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            {HOW_IT_WORKS_STEPS.map((s, idx) => {
              const Icon = s.icon
              return (
                <div key={s.step} className="contents">
                  <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-card p-5 sm:p-6 relative flex flex-col justify-between">
                    <div>
                      <span className="text-xs font-extrabold text-secondary bg-secondary-50 px-2.5 py-1 rounded-full">
                        Step {s.step}
                      </span>
                      <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary flex items-center justify-center my-4">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-primary mb-2">{s.title}</h3>
                      <p className="text-xs text-ink-muted leading-relaxed">{s.desc}</p>
                    </div>
                  </div>
                  {idx < HOW_IT_WORKS_STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      data-testid={`workflow-arrow-${idx + 1}`}
                      className="flex items-center justify-center shrink-0 py-1 lg:py-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-primary-50 border border-blue-200 text-secondary flex items-center justify-center shadow-xs">
                        <ArrowRight className="hidden lg:block w-4 h-4" />
                        <ArrowDown className="lg:hidden w-4 h-4" />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-transparent border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">Platform Capabilities</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-primary mb-3">
              Designed as a Scalable Agentic AI Ecosystem
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              From verified discovery to intelligent checklists, every module works together to minimize
              manual searching and prevent missed opportunities.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 p-6 bg-white hover:shadow-card transition-shadow"
                >
                  <div className="w-10 h-10 rounded-xl bg-secondary-50 text-secondary flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-primary mb-1.5">{f.title}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{f.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Illustrative Statistics Section */}
      <section className="py-16 bg-primary/95 backdrop-blur-sm text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10">
            <div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-widest bg-white/15 px-3 py-1 rounded-full text-blue-100 mb-2">
                Platform Highlights
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold">Built for Clarity &amp; Student Trust</h2>
            </div>
            <p className="text-xs text-blue-200 max-w-sm">
              Sign in to view your personalized matches, application URLs, required documents, and deadline charts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PLATFORM_HIGHLIGHTS.map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-white/10 border border-white/15 p-6">
                <p className="text-3xl font-extrabold text-white mb-1">{stat.value}</p>
                <p className="text-sm font-bold text-blue-100">{stat.label}</p>
                <p className="text-xs text-blue-200 mt-1">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-transparent">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-8 sm:p-12 text-center">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-primary mb-3">
              Your Education Deserves Every Opportunity.
            </h2>
            <p className="text-sm sm:text-base text-ink-muted max-w-xl mx-auto mb-7">
              Create your student profile today, explore verified scholarship listings, and prepare your
              applications with clarity.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to={exploreTarget}>
                <Button variant="secondary" size="lg">
                  <span>{isAuthenticated ? 'Start Discovering Scholarships' : 'Sign In to Discover Scholarships'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="outline" size="lg">
                  <span>Create Student Account</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
