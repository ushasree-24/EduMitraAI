import { ShieldCheck, Target, Compass, FileCheck2, AlertTriangle } from 'lucide-react'

const STUDENT_PROBLEMS = [
  'Scholarship details are scattered across dozens of government, university, and private websites.',
  'It is hard to tell which scholarship portals are official and which links are outdated.',
  'Checking grades, family income limits, and state rules one by one takes hours.',
  'Students often miss deadlines or forget required certificates before applying.',
]

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12 animate-fade-in">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-2">About Us</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-primary mb-4">
          Simple, Trustworthy Scholarship Discovery for Every Student
        </h1>
        <p className="text-base text-ink-muted leading-relaxed">
          <strong>Scholarship Eligibility Discovery Agent</strong> helps students find verified scholarships,
          understand their eligibility in seconds, see exact required documents, and apply directly on official websites.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-7">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-10 h-10 rounded-xl bg-warning-50 text-amber-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-primary">Why Finding Scholarships Is Hard</h2>
          </div>
          <ul className="space-y-3 text-sm text-ink-muted">
            {STUDENT_PROBLEMS.map((problem) => (
              <li key={problem} className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                <span className="leading-relaxed">{problem}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-7">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-10 h-10 rounded-xl bg-success-50 text-success flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-primary">How We Help</h2>
          </div>
          <ul className="space-y-3 text-sm text-ink-muted">
            <li className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success mt-2 shrink-0" />
              <span>Shows where every scholarship comes from along with its official application link.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success mt-2 shrink-0" />
              <span>Matches your course, grades, income, and state to give clear eligibility answers.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success mt-2 shrink-0" />
              <span>Lists required documents, tracks applications, and alerts you before deadlines close.</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 shadow-card rounded-2xl p-7">
          <div className="flex items-center gap-2.5 mb-3">
            <Compass className="w-6 h-6 text-secondary" />
            <h2 className="text-xl font-bold text-primary">Our Vision</h2>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            Ensure every deserving student discovers genuine scholarships easily without missing deadlines
            or worrying about unverified links.
          </p>
        </div>

        <div className="bg-white border border-slate-200 shadow-card rounded-2xl p-7">
          <div className="flex items-center gap-2.5 mb-3">
            <Target className="w-6 h-6 text-secondary" />
            <h2 className="text-xl font-bold text-primary">Our Mission</h2>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            Provide a fast, transparent, student-friendly portal with clear eligibility checks,
            document checklists, and official application links.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-8">
        <h2 className="text-xl font-bold text-primary mb-5">4 Pillars of Trust</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              title: '1. Verified Sources',
              desc: 'Every listing shows the source portal and passes admin checks before appearing.',
            },
            {
              title: '2. Document Readiness',
              desc: 'Upload marks memos or certificates to check what you already have and what is missing.',
            },
            {
              title: '3. Exact Eligibility',
              desc: 'Checks your CGPA, income, course, and state rules clearly so you know where you qualify.',
            },
            {
              title: '4. Helpful AI Assistant',
              desc: 'Ask questions in plain language to find scholarships, required documents, and apply steps.',
            },
          ].map((box) => (
            <div key={box.title} className="bg-surface rounded-xl border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-primary mb-1.5">
                <FileCheck2 className="w-4 h-4 text-secondary" />
                <span>{box.title}</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">{box.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
