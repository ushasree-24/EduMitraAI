import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ShieldCheck,
  FileCheck2,
  Clock,
  FolderOpen,
  Bot,
  BarChart3,
  KeyRound,
  UserCog,
  ScrollText,
  Settings,
  LogOut,
  ShieldAlert,
  Menu,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const ADMIN_MENU = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/provider-verification', label: 'Provider Verification', icon: ShieldCheck },
  { to: '/admin/scholarship-verification', label: 'Scholarship Verification', icon: FileCheck2 },
  { to: '/admin/pending-approvals', label: 'Pending Approvals', icon: Clock },
  { to: '/admin/documents', label: 'Document Management', icon: FolderOpen },
  { to: '/admin/agent-monitoring', label: 'Agent Monitoring', icon: Bot },
  { to: '/admin/reports', label: 'Reports and Analytics', icon: BarChart3 },
  { to: '/admin/api-keys', label: 'API Keys & Usage', icon: KeyRound },
  { to: '/admin/users', label: 'User Management', icon: UserCog },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip flex bg-transparent">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-primary-800 text-white flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="min-h-[4.75rem] px-4 py-2.5 flex items-center justify-between border-b border-white/15">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            title="Return to Home Page"
            aria-label="EduMitra AI Home"
            className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/10 transition-colors group min-w-0 flex-1"
          >
            <span className="brand-logo-box w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white p-1 shadow-sm shrink-0 overflow-hidden">
              <img
                src="/edumitra-logo.png"
                alt="EduMitra AI logo"
                className="brand-logo-img w-full h-full object-contain group-hover:scale-105 transition-transform"
              />
            </span>
            <div className="leading-tight min-w-0">
              <p className="text-base font-black tracking-tight text-white truncate">EduMitra AI</p>
              <p className="text-[11px] text-blue-200 truncate">Home Page &rarr;</p>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden p-1 text-blue-200 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {ADMIN_MENU.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-secondary text-white shadow-sm'
                      : 'text-blue-100 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t border-white/15">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-500/20 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 w-full">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-primary hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-primary">
                Administrative Verification Console
              </h1>
              <p className="text-xs text-ink-subtle">
                EduMitra AI &bull; Evidence-Required Approval &amp; Provider Control
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center rounded-xl border border-slate-200 bg-surface/60 p-1 gap-1">
              <button
                type="button"
                onClick={() => navigate('/admin/settings')}
                className="inline-flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg hover:bg-white transition-colors"
                title="Admin Settings"
              >
                <div className="w-7 h-7 rounded-full bg-primary-800 text-white text-xs font-bold flex items-center justify-center">
                  {(user?.full_name || 'A').charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
                  {user?.full_name || 'Administrator'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-danger hover:bg-red-50 transition-colors border-l border-slate-200"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
