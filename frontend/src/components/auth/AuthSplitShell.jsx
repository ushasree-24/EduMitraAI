import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

export default function AuthSplitShell({ badge = 'EduMitra AI Portal', children }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-10 sm:py-12 bg-transparent animate-fade-in">
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10">
        {/* Left side: Prominent transparent background EduMitra AI logo */}
        <div
          data-testid="auth-left-logo-panel"
          className="lg:col-span-5 flex flex-col items-center text-center px-4 py-4 select-none"
        >
          <Link to="/" className="group inline-flex flex-col items-center">
            <img
              src="/edumitra-logo.png"
              alt="EduMitra AI background logo"
              className="brand-logo-img w-52 sm:w-64 lg:w-72 h-auto object-contain mix-blend-multiply opacity-90 group-hover:scale-[1.02] transition-transform duration-200"
            />
          </Link>
          <div className="mt-4 space-y-1.5 max-w-sm">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/55 backdrop-blur-sm border border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-primary">
              <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
              {badge}
            </span>
            <p className="text-sm font-semibold text-primary">
              An intelligent companion for educational funding
            </p>
            <p className="text-xs text-ink-muted leading-relaxed">
              Verified government portals, deterministic eligibility checks, and guided document readiness.
            </p>
          </div>
        </div>

        {/* Right side: Transparent frosted glass form container */}
        <div className="lg:col-span-7 flex justify-center w-full">{children}</div>
      </div>
    </div>
  )
}
