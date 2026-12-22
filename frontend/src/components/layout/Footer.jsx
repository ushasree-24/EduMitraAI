import { Link } from 'react-router-dom'
import { GraduationCap, ShieldCheck, Mail, MapPin } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

export default function Footer() {
  const { isAuthenticated } = useAuth()
  return (
    <footer className="bg-primary-800 text-slate-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="brand-logo-box inline-flex items-center justify-center rounded-xl bg-white p-1 shadow-sm">
                <img
                  src="/edumitra-logo.png"
                  alt="EduMitra AI logo"
                  className="brand-logo-img h-12 w-auto object-contain"
                />
              </span>
              <div>
                <p className="text-base font-black text-white tracking-tight">EduMitra AI</p>
                <p className="text-xs text-blue-200">Educational Funding Companion</p>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              An intelligent companion for educational funding designed to help students discover genuine
              opportunities, evaluate eligibility, and apply with confidence.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 bg-white/10 px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Scholarships Only</span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-white transition-colors">Home</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link to="/how-it-works" className="hover:text-white transition-colors">How It Works</Link></li>
              {isAuthenticated ? (
                <li><Link to="/scholarships" className="hover:text-white transition-colors">Verified Scholarships</Link></li>
              ) : (
                <li><Link to="/login" className="hover:text-white transition-colors">Student Login</Link></li>
              )}
              <li><Link to="/contact" className="hover:text-white transition-colors">Contact & FAQ</Link></li>
              <li><Link to="/admin/login" className="hover:text-white transition-colors text-blue-200">Admin Portal</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Platform Features</h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li><Link to="/features" className="hover:text-white">Provider & Source Verification</Link></li>
              <li><Link to="/features" className="hover:text-white">Rule-Based Eligibility Engine</Link></li>
              <li><Link to="/features" className="hover:text-white">AI-Powered Recommendations</Link></li>
              <li><Link to="/features" className="hover:text-white">Document OCR Extraction</Link></li>
              <li><Link to="/features" className="hover:text-white">Application Checklists</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Contact Information</h4>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
                <span>support@edumitra.edu</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-blue-300 mt-0.5 shrink-0" />
                <span>Department of CSE, Student Innovation Hub, Telangana, India</span>
              </li>
            </ul>
            <div className="mt-5 flex items-center gap-4 text-xs text-slate-400">
              <Link to="/privacy" className="hover:text-white underline">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-white underline">Terms & Conditions</Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/15 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} EduMitra AI. All rights reserved.</p>
          <p>An intelligent companion for educational funding</p>
        </div>
      </div>
    </footer>
  )
}
