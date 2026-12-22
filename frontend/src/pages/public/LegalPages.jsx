export function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5 animate-fade-in">
      <h1 className="text-3xl font-extrabold text-primary">Privacy Policy</h1>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-7 space-y-4 text-sm text-ink-muted leading-relaxed">
        <p>
          The <strong>Scholarship Eligibility Discovery Agent</strong> collects only the academic,
          demographic, and financial details needed to match students with verified scholarship criteria.
        </p>
        <p>
          Passwords are stored exclusively using strong cryptographic hashing (bcrypt), and API access is
          secured through signed JWT tokens with strict role-based permissions.
        </p>
        <p>
          Student profile data is never sold or shared with unverified third-party websites.
        </p>
      </div>
    </div>
  )
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-5 animate-fade-in">
      <h1 className="text-3xl font-extrabold text-primary">Terms & Conditions</h1>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-7 space-y-4 text-sm text-ink-muted leading-relaxed">
        <p>
          Students registering on the platform agree to provide accurate academic and financial details for
          fair eligibility evaluation.
        </p>
        <p>
          While administrators verify scholarship providers and official URLs before listing approval, final
          award decisions remain solely with the respective official scholarship authority.
        </p>
      </div>
    </div>
  )
}
